// @ts-check
// Base de dados sob controlo de Andre: CRUD de epocas, paises, clubes,
// campeonatos/fases, equipas, escaloes e atletas. Muse/FAP contribuem;
// o registo manual + tombstones em organizacao mandam e nao ressuscitam.
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
import { normalizeEscalao, escalaoBase, escalaoComGenero, normalizeGenero,
  generoLabel } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";

export const DATABASE_TYPES = Object.freeze({
  seasons: "Épocas", countries: "Países", clubs: "Clubes",
  competitions: "Competições", phases: "Fases/Zonas e eliminatórias",
  teams: "Equipas",
  escaloes: "Escalões", athletes: "Atletas"
});
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const clean = v => String(v || "").replace(/\s+/g, " ").trim();
const slug = v => HandballIdentity.normalizeIdentityText(v).replace(/\s+/g, "-") || "por-definir";
const nowIso = opts => opts?.now || new Date().toISOString();
const uid = (type, label) => "manual:" + type + ":" + slug(label) + ":" +
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const seasonClean = v => {
  const m = clean(v).replace("/", "-").match(/(20\d{2})\s*-\s*(\d{2}|20\d{2})/);
  return m ? m[1] + "-" + String(m[2]).slice(-2) : clean(v);
};
const stripAccentsName = v => clean(v).normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "");

export function ensureDatabaseRegistry(store) {
  if (!store.organizacao || typeof store.organizacao !== "object")
    store.organizacao = HandballOrganization.emptyOrganization();
  const org = store.organizacao;
  if (!org.manual || typeof org.manual !== "object")
    org.manual = HandballOrganization.emptyManualOrganization();
  HandballOrganization.ORGANIZATION_MANUAL_KEYS.forEach(k => {
    if (!Array.isArray(org.manual[k])) org.manual[k] = [];
  });
  if (!org.deleted || typeof org.deleted !== "object" || Array.isArray(org.deleted))
    org.deleted = {};
  if (!Array.isArray(org.audit)) org.audit = [];
  if (!store.atletas || typeof store.atletas !== "object") store.atletas = {};
  if (!store.deletedAtletas || typeof store.deletedAtletas !== "object")
    store.deletedAtletas = {};
  return org;
}
function orgOf(store) {
  ensureDatabaseRegistry(store);
  return HandballOrganization.applyOrganization(store);
}
export function databaseLabel(type, row) {
  if (!row) return "";
  if (type === "seasons") return row.label || row.season || "";
  if (type === "phases") return row.label ||
    [row.name, row.zone].filter(Boolean).join(" · ") ||
    HandballOrganization.stageUnknownLabel(row.kind ||
      HandballOrganization.competitionKindFor(row.competitionName, row.competitionCode));
  if (type === "escaloes") return row.label || "";
  if (type === "athletes") return row.nomeCurto || row.nome || row.id || "";
  return row.name || row.label || row.id || "";
}
export function listDatabaseEntities(store, type) {
  const org = orgOf(store);
  if (type === "athletes") return Object.entries(store.atletas || {})
    .filter(([id]) => !(store.deletedAtletas || {})[id])
    .map(([id, a]) => ({ ...clone(a), id, cipa: a.cipa || (String(id).startsWith("manual-atleta:") ? "" : id),
      memberships: clone(org.memberships.filter(m => String(m.cipa) === String(id))) }))
    .sort((a, b) => databaseLabel(type, a).localeCompare(databaseLabel(type, b), "pt"));
  const rows = clone(org[type] || []);
  if (type === "phases") {
    rows.forEach(r => {
      const comp = (org.competitions || []).find(c => c.id === r.competitionId);
      if (comp) { r.competitionName = comp.name; r.competitionCode = comp.code;
        r.kind = r.kind || comp.kind; r.stageKind = r.stageKind || comp.stageKind; }
      if (!r.label || /por definir$/i.test(r.label) ||
          /^eliminatorias$/i.test(r.label))
        r.label = HandballOrganization.stageUnknownLabel(r.kind);
    });
    rows.sort((a, b) =>
      String(a.competitionName || "").localeCompare(String(b.competitionName || ""), "pt") ||
      HandballOrganization.compareStageLabels(a.label, b.label));
  }
  if (type === "competitions") rows.forEach(r => {
    r.participations = clone((org.participations || [])
      .filter(part => part.competitionId === r.id));
  });
  if (type === "teams") rows.forEach(r => {
    r.memberships = clone((org.memberships || [])
      .filter(m => m.teamEntityId === r.id)
      .sort((a, b) => String(b.season || "").localeCompare(String(a.season || "")) ||
        (Number(a.numero) || 999) - (Number(b.numero) || 999) ||
        String(a.nome || "").localeCompare(String(b.nome || ""), "pt")));
  });
  return rows;
}
export function getDatabaseEntity(store, type, id) {
  return listDatabaseEntities(store, type).find(r => String(r.id) === String(id)) || null;
}
function identityOf(type, row) {
  return HandballOrganization.organizationIdentityKeys(type, row);
}
function duplicate(store, type, row, selfId) {
  const keys = new Set(identityOf(type, row).filter(k => !k.startsWith("id:")));
  if (!keys.size) return null;
  return listDatabaseEntities(store, type).find(r => String(r.id) !== String(selfId || "") &&
    identityOf(type, r).some(k => keys.has(k))) || null;
}
function audit(store, action, type, row, extra = {}, opts = {}) {
  const org = ensureDatabaseRegistry(store);
  org.audit.push({ id: "audit:" + Date.now().toString(36) +
    Math.random().toString(36).slice(2, 7), at: nowIso(opts), action, type,
    entityId: row?.id || extra.entityId || "", label: databaseLabel(type, row) || extra.label || "",
    mode: extra.mode || "", targetId: extra.targetId || "",
    impact: extra.impact || null, actor: "Andre" });
  if (org.audit.length > 500) org.audit = org.audit.slice(-500);
}
export function databaseSnapshot(store) {
  const keys = ["games", "equipas", "atletas", "deletedAtletas", "deletedGames",
    "treinos", "deletedTreinos", "fap", "gestao", "playbook", "recuperacao",
    "coachOs", "organizacao", "minhaEquipa", "posjogo"];
  return { schema: "handball_muse_database_undo", version: 1,
    savedAt: new Date().toISOString(),
    store: Object.fromEntries(keys.map(k => [k, clone(store[k])])) };
}
export function restoreDatabaseSnapshot(store, snapshot) {
  if (!snapshot?.store || typeof snapshot.store !== "object")
    throw new Error("Backup/undo invalido.");
  Object.entries(snapshot.store).forEach(([k, v]) => { store[k] = clone(v); });
  ensureDatabaseRegistry(store);
  HandballOrganization.applyOrganization(store);
  return true;
}

// --- referencias -----------------------------------------------------------
const gestaoCollections = ["events", "myTeams", "sessions", "templates",
  "availability", "development", "library", "boards", "operation", "communications"];
function eachRecord(store, fn) {
  (store.games || []).forEach(g => fn(g, "jogos"));
  (store.equipas || []).forEach(r => fn(r, "catalogo"));
  (store.treinos || []).forEach(r => fn(r, "treinos"));
  gestaoCollections.forEach(k => (store.gestao?.[k] || []).forEach(r => fn(r, "gestao")));
  (store.playbook?.plays || []).forEach(r => fn(r, "playbook"));
  (store.recuperacao?.records || []).forEach(r => fn(r, "recuperacao"));
  Object.values(store.coachOs?.escaloes || {}).forEach(r => fn(r, "coachOs"));
  Object.values(store.posjogo?.games || {}).forEach(r => fn(r, "posjogo"));
  Object.values(store.atletas || {}).forEach(a =>
    (a.inscricoes || []).forEach(r => fn(r, "inscricoes")));
}
function matches(store, type, row, rec) {
  if (!rec || typeof rec !== "object") return false;
  const id = String(row.id || "");
  const countryOf = r => r.countryId || r.oppCountryId || "pais:pt";
  const nameHit = (values, target) => !!target && values.some(v => v &&
    HandballIdentity.sameTeamIdentity(v, target));
  if (type === "countries") return rec.countryId === id || rec.oppCountryId === id ||
    (row.code && [rec.countryCode, rec.oppCountryCode].includes(row.code)) ||
    (row.name && (rec.countryName === row.name || rec.oppCountryName === row.name ||
      rec.pais === row.name));
  if (type === "seasons") return [rec.season, rec.epoca]
    .some(v => seasonClean(v) === row.season) &&
    countryOf(rec) === (row.countryId || "pais:pt");
  if (type === "clubs") return rec.clubId === id || rec.oppClubId === id ||
    nameHit([rec.clubName, rec.oppClubName, rec.teamName, rec.oppName,
      rec.equipa, rec.team, rec.name], row.name);
  if (type === "teams") {
    if (rec.teamEntityId === id || rec.oppTeamEntityId === id) return true;
    const esc = normalizeEscalao(rec.escalao);
    if (esc && esc !== normalizeEscalao(row.escalao)) return false;
    if (rec.variant && row.variant && rec.variant !== row.variant) return false;
    return nameHit([rec.teamEntityName, rec.oppTeamEntityName], row.name) ||
      nameHit([rec.teamName, rec.oppName, rec.equipa, rec.team, rec.name,
        rec.clubName, rec.oppClubName], row.clubName);
  }
  if (type === "competitions") {
    if (rec.competitionEntityId === id || rec.competitionId === id) return true;
    const season = seasonClean(rec.season || rec.epoca);
    if (season && season !== row.season) return false;
    if (rec.escalao && normalizeEscalao(rec.escalao) !== normalizeEscalao(row.escalao))
      return false;
    if (countryOf(rec) !== (row.countryId || "pais:pt")) return false;
    const text = HandballIdentity.normalizeIdentityText(
      [rec.competition, rec.competitionName, rec.campeonato, rec.competitionCode]
        .filter(Boolean).join(" "));
    return !!text && [row.code, row.name].filter(Boolean).some(v =>
      text.split(" ").includes(HandballIdentity.normalizeIdentityText(v)) ||
      text.includes(HandballIdentity.normalizeIdentityText(v)));
  }
  if (type === "phases") {
    if (rec.phaseEntityId === id || rec.phaseId === id) return true;
    const label = rec.phaseLabel || rec.eliminatoria ||
      [rec.phaseName, rec.zone].filter(Boolean).join(" · ");
    if (!label || !row.label || slug(label) !== slug(row.label)) return false;
    return !rec.competitionEntityId && !rec.competitionId ||
      rec.competitionEntityId === row.competitionId ||
      rec.competitionId === row.competitionId;
  }
  if (type === "escaloes") return normalizeEscalao(rec.escalao) ===
    normalizeEscalao(row.label);
  if (type === "athletes") return String(rec.cipa || rec.athleteCipa || "") === id ||
    String(rec.cipa || "") === String(row.cipa || "");
  return false;
}
function walkObjects(root, fn, seen = new Set()) {
  if (!root || typeof root !== "object" || seen.has(root)) return;
  seen.add(root); fn(root);
  Object.values(root).forEach(v => walkObjects(v, fn, seen));
}
function athleteRefCount(store, id) {
  let n = 0;
  [store.gestao, store.posjogo, store.playbook, store.coachOs]
    .forEach(root => walkObjects(root, obj => {
      if (String(obj.cipa || obj.athleteCipa || "") === String(id)) n++;
    }));
  return n;
}
export function databaseImpact(store, type, id) {
  const row = getDatabaseEntity(store, type, id);
  if (!row) throw new Error("Entidade nao encontrada.");
  const counts = { jogos: 0, eventos: 0, catalogo: 0, treinos: 0, gestao: 0,
    playbook: 0, recuperacao: 0, coachOs: 0, posjogo: 0, inscricoes: 0, fap: 0,
    seleccoes: 0, participacoes: 0, memberships: 0, equipas: 0,
    campeonatos: 0, fases: 0, clubes: 0, atletas: 0 };
  const org = orgOf(store);
  eachRecord(store, (rec, cat) => {
    if (matches(store, type, row, rec)) {
      counts[cat] = (counts[cat] || 0) + 1;
      if (cat === "jogos") counts.eventos += (rec.events || []).length;
    }
  });
  if (type === "athletes") {
    (store.games || []).forEach(g => {
      counts.eventos += (g.events || []).filter(e => String(e.cipa || "") === String(id)).length;
      Object.values(g.rosters || {}).forEach(list => {
        counts.atletas += (list || []).filter(p => Array.isArray(p) && String(p[2] || "") === String(id)).length;
      });
    });
    counts.gestao = Math.max(counts.gestao, athleteRefCount(store, id));
  }
  counts.participacoes = (org.participations || []).filter(r =>
    matches(store, type, row, r) || (type === "teams" && r.teamEntityId === id) ||
    (type === "competitions" && r.competitionId === id) ||
    (type === "phases" && r.phaseId === id)).length;
  counts.memberships = (org.memberships || []).filter(m =>
    (type === "teams" && m.teamEntityId === id) ||
    (type === "clubs" && m.clubId === id) ||
    (type === "seasons" && m.season === row.season) ||
    (type === "athletes" && String(m.cipa) === String(id))).length;
  counts.seleccoes = (store.gestao?.myTeams || []).filter(r =>
    (type === "teams" && r.teamEntityId === id) ||
    (type === "seasons" && r.season === row.season)).length;
  counts.equipas = (org.teams || []).filter(t =>
    (type === "countries" && t.countryId === id) ||
    (type === "clubs" && t.clubId === id) ||
    (type === "seasons" && (t.seasons || []).includes(row.season)) ||
    (type === "escaloes" && normalizeEscalao(t.escalao) === normalizeEscalao(row.label))).length;
  counts.clubes = (org.clubs || []).filter(c => type === "countries" && c.countryId === id).length;
  counts.campeonatos = (org.competitions || []).filter(c =>
    (type === "countries" && c.countryId === id) ||
    (type === "seasons" && c.season === row.season) ||
    (type === "escaloes" && normalizeEscalao(c.escalao) === normalizeEscalao(row.label))).length;
  counts.fases = (org.phases || []).filter(ph =>
    type === "competitions" && ph.competitionId === id).length;
  counts.fap = (org.fapTeams || []).filter(r =>
    (type === "teams" && r.teamEntityId === id) ||
    (type === "clubs" && r.clubId === id) ||
    (type === "countries" && r.countryId === id) ||
    (type === "seasons" && r.season === row.season) ||
    (type === "competitions" && r.competitionId === id) ||
    (type === "phases" && r.phaseId === id) ||
    (type === "escaloes" && normalizeEscalao(r.escalao) === normalizeEscalao(row.label))).length;
  if (type === "athletes") counts.fap = Object.values(store.fap?.escaloes || {})
    .reduce((n, esc) => n + (esc.equipas || []).reduce((m, t) => m +
      (t.plantel || []).filter(p => String(p.cipa || "") === String(id)).length, 0), 0);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { row, counts, total };
}

function replaceManualAndOfficialRefs(store, type, oldRow, newRow) {
  const oldId = String(oldRow.id || ""), newId = String(newRow.id || "");
  const manual = store.organizacao?.manual || {};
  const rows = Object.values(manual).flatMap(v => Array.isArray(v) ? v : []);
  rows.forEach(rec => {
    if (type === "countries" && rec.countryId === oldId) {
      rec.countryId = newId; rec.countryName = newRow.name;
      rec.countryCode = newRow.code || "";
    } else if (type === "seasons") {
      if (rec.seasonId === oldId) rec.seasonId = newId;
      if (seasonClean(rec.season) === oldRow.season &&
          (rec.countryId || "pais:pt") === (oldRow.countryId || "pais:pt"))
        rec.season = newRow.season;
      if (Array.isArray(rec.seasons)) rec.seasons = rec.seasons.map(v =>
        seasonClean(v) === oldRow.season ? newRow.season : v);
    } else if (type === "clubs") {
      if (rec.clubId === oldId) { rec.clubId = newId; rec.clubName = newRow.name; }
      if (rec.oppClubId === oldId) { rec.oppClubId = newId; rec.oppClubName = newRow.name; }
    } else if (type === "teams") {
      if (rec.teamEntityId === oldId || (!rec.teamEntityId && matches(store, type, oldRow, rec))) {
        rec.teamEntityId = newId; rec.teamEntityName = newRow.name;
        rec.clubId = newRow.clubId; rec.clubName = newRow.clubName;
        rec.escalao = newRow.escalao; rec.escalaoBase = newRow.escalaoBase;
        rec.genero = newRow.genero; rec.gender = newRow.genero;
      }
    } else if (type === "competitions") {
      if (rec.competitionId === oldId) {
        rec.competitionId = newId; rec.competitionName = newRow.name;
        rec.competitionCode = newRow.code || "";
      }
    } else if (type === "phases") {
      if (rec.phaseId === oldId) {
        rec.phaseId = newId; rec.phaseLabel = newRow.label;
        rec.phaseName = newRow.name || ""; rec.zone = newRow.zone || "";
        rec.eliminatoria = newRow.eliminatoria || "";
        rec.eliminatoriaOrder = newRow.eliminatoriaOrder ?? null;
        rec.stageKind = newRow.stageKind || rec.stageKind;
        rec.kind = newRow.kind || rec.kind;
      }
    } else if (type === "escaloes" &&
        normalizeEscalao(rec.escalao) === normalizeEscalao(oldRow.label)) {
      rec.escalao = newRow.label; rec.escalaoBase = newRow.escalaoBase;
      rec.genero = newRow.genero; rec.gender = newRow.genero;
      if (rec.name && oldRow.label && rec.name.includes(oldRow.label))
        rec.name = rec.name.replace(oldRow.label, newRow.label);
    }
  });
  // FAP e contribuinte: renomear/fundir actualiza a copia local; a
  // recolha seguinte complementa sem recriar o apagado (tombstone).
  Object.values(store.fap?.escaloes || {}).forEach(esc => {
    if (type === "seasons" && seasonClean(esc.epoca || esc.season) === oldRow.season)
      esc.epoca = newRow.season;
    if (type === "escaloes" &&
        normalizeEscalao(esc.label || esc.escalao) === normalizeEscalao(oldRow.label))
      esc.label = newRow.label;
    if (type === "competitions" &&
        HandballIdentity.normalizeIdentityText(esc.competicao || "") ===
        HandballIdentity.normalizeIdentityText(oldRow.code || oldRow.name))
      esc.competicao = newRow.code || newRow.name;
    (esc.equipas || []).forEach(t => {
      if (type === "clubs" && HandballIdentity.sameTeamIdentity(t.nome, oldRow.name))
        t.nome = newRow.name;
      if (type === "teams" && HandballIdentity.sameTeamIdentity(t.nome, oldRow.clubName) &&
          normalizeEscalao(esc.label || esc.escalao) === normalizeEscalao(oldRow.escalao))
        t.nome = newRow.clubName;
    });
    ["calendario", "jogos"].forEach(k => (esc[k] || []).forEach(g => {
      if (type === "clubs") ["casa", "fora", "equipaCasa", "equipaFora"].forEach(f => {
        if (g[f] && HandballIdentity.sameTeamIdentity(g[f], oldRow.name)) g[f] = newRow.name;
      });
      if (type === "seasons" && seasonClean(g.epoca || g.season) === oldRow.season)
        g.epoca = newRow.season;
    }));
  });
  if (type === "clubs" && store.minhaEquipa === oldRow.name)
    store.minhaEquipa = newRow.name;
}

function replaceRefs(store, type, oldRow, newRow) {
  if (!oldRow || !newRow) return;
  const oldId = String(oldRow.id || ""), newId = String(newRow.id || "");
  eachRecord(store, rec => {
    if (type === "countries") {
      [["countryId", "countryName", "countryCode"], ["oppCountryId", "oppCountryName", "oppCountryCode"]]
        .forEach(([idF, nameF, codeF]) => {
          if (rec[idF] === oldId || rec[nameF] === oldRow.name) {
            rec[idF] = newId; rec[nameF] = newRow.name; rec[codeF] = newRow.code || "";
          }
        });
      if (rec.pais === oldRow.name) rec.pais = newRow.name;
    } else if (type === "seasons") {
      if ((rec.countryId || "pais:pt") === (oldRow.countryId || "pais:pt"))
        ["season", "epoca"].forEach(f => {
          if (seasonClean(rec[f]) === oldRow.season) rec[f] = newRow.season;
        });
      if (rec.seasonId === oldId) rec.seasonId = newId;
    } else if (type === "clubs") {
      [["clubId", "clubName"], ["oppClubId", "oppClubName"]].forEach(([idF, nameF]) => {
        if (rec[idF] === oldId) { rec[idF] = newId; rec[nameF] = newRow.name; }
      });
      ["equipa", "team", "teamName", "oppName"].forEach(f => {
        if (rec[f] && HandballIdentity.sameTeamIdentity(rec[f], oldRow.name))
          rec[f] = newRow.name;
      });
      if (rec.name && rec.escalao &&
          HandballIdentity.sameTeamIdentity(rec.name, oldRow.name))
        rec.name = newRow.name;
      if (store.minhaEquipa === oldRow.name) store.minhaEquipa = newRow.name;
    } else if (type === "teams") {
      if (rec.teamEntityId === oldId || (!rec.teamEntityId && matches(store, type, oldRow, rec))) {
        rec.teamEntityId = newId; rec.teamEntityName = newRow.name;
        rec.clubId = newRow.clubId; rec.clubName = newRow.clubName;
        rec.countryId = newRow.countryId; rec.countryName = newRow.countryName;
        if ("teamName" in rec) rec.teamName = newRow.clubName || newRow.name;
        if ("team" in rec) rec.team = newRow.clubName || newRow.name;
        if ("equipa" in rec) rec.equipa = newRow.clubName || newRow.name;
        if ("escalao" in rec) rec.escalao = newRow.escalao;
        rec.genero = newRow.genero; rec.gender = newRow.genero;
      }
      if (rec.oppTeamEntityId === oldId ||
          (!rec.oppTeamEntityId && rec.oppName &&
           HandballIdentity.sameTeamIdentity(rec.oppName, oldRow.clubName) &&
           normalizeEscalao(rec.escalao) === normalizeEscalao(oldRow.escalao))) {
        rec.oppTeamEntityId = newId; rec.oppTeamEntityName = newRow.name;
        rec.oppClubId = newRow.clubId; rec.oppClubName = newRow.clubName;
        if ("oppName" in rec) rec.oppName = newRow.clubName || newRow.name;
        rec.oppGenero = newRow.genero;
      }
    } else if (type === "competitions") {
      if (rec.competitionEntityId === oldId || rec.competitionId === oldId ||
          matches(store, type, oldRow, rec)) {
        rec.competitionEntityId = newId; rec.competitionId = newId;
        rec.competitionName = newRow.name; rec.competitionCode = newRow.code || "";
        const phase = rec.phaseLabel || "";
        if ("competition" in rec) rec.competition = phase ? newRow.name + " · " + phase : newRow.name;
        if ("campeonato" in rec) rec.campeonato = newRow.name;
      }
    } else if (type === "phases") {
      if (rec.phaseEntityId === oldId || rec.phaseId === oldId ||
          matches(store, type, oldRow, rec)) {
        rec.phaseEntityId = newId; rec.phaseId = newId;
        rec.phaseName = newRow.name || ""; rec.zone = newRow.zone || "";
        rec.phaseLabel = newRow.label || "";
        rec.eliminatoria = newRow.eliminatoria || "";
        rec.eliminatoriaOrder = newRow.eliminatoriaOrder ?? null;
        rec.stageKind = newRow.stageKind || rec.stageKind;
        rec.competitionKind = newRow.kind || rec.competitionKind;
        if (rec.competitionName && "competition" in rec)
          rec.competition = rec.phaseLabel ? rec.competitionName + " · " + rec.phaseLabel : rec.competitionName;
      }
    } else if (type === "escaloes") {
      if (normalizeEscalao(rec.escalao) === normalizeEscalao(oldRow.label)) {
        rec.escalao = newRow.label; rec.escalaoBase = newRow.escalaoBase;
        rec.genero = newRow.genero; rec.gender = newRow.genero;
      }
    }
  });
  if (type === "seasons" && store.gestao?.settings?.myTeamsSeason === oldRow.season)
    store.gestao.settings.myTeamsSeason = newRow.season;
  replaceManualAndOfficialRefs(store, type, oldRow, newRow);
  if (type === "athletes") replaceAthleteRefs(store, oldRow, newRow);
}
function replaceAthleteRefs(store, oldRow, newRow) {
  const oldId = String(oldRow.id), newId = String(newRow.id);
  const name = newRow.nomeCurto || newRow.nome || "";
  (store.games || []).forEach(g => {
    (g.events || []).forEach(e => {
      if (String(e.cipa || "") === oldId) {
        e.cipa = newRow.cipa || newId; if (name) e.jogadora = name;
      }
    });
    Object.values(g.rosters || {}).forEach(list => (list || []).forEach(p => {
      if (Array.isArray(p) && String(p[2] || "") === oldId) {
        p[2] = newRow.cipa || newId; if (name) p[1] = name;
      }
    }));
    ["lineups", "lineupStints", "minutes"].forEach(k => {
      const walk = v => {
        if (!v || typeof v !== "object") return;
        if (String(v.cipa || "") === oldId) v.cipa = newRow.cipa || newId;
        Object.values(v).forEach(walk);
      };
      walk(g[k]);
    });
  });
  [store.gestao, store.posjogo, store.playbook, store.coachOs]
    .forEach(root => walkObjects(root, obj => {
      if (String(obj.cipa || "") === oldId) {
        obj.cipa = newRow.cipa || newId; if (name && "nome" in obj) obj.nome = name;
      }
      if (String(obj.athleteCipa || "") === oldId) {
        obj.athleteCipa = newRow.cipa || newId;
        if (name && "athleteName" in obj) obj.athleteName = name;
      }
    }));
  Object.values(store.fap?.escaloes || {}).forEach(esc =>
    (esc.equipas || []).forEach(t => (t.plantel || []).forEach(p => {
      if (String(p.cipa || "") === oldId) {
        p.cipa = newRow.cipa || newId; if (name) p.nomeCurto = name;
      }
    })));
  (store.organizacao?.manual?.memberships || []).forEach(m => {
    if (String(m.cipa || "") === oldId) {
      m.cipa = String(newRow.cipa || newId); if (name) m.nome = name;
    }
  });
  (store.treinos || []).forEach(s => (s.presencas || []).forEach(p => {
    if (String(p.cipa || "") === oldId) { p.cipa = newRow.cipa || newId; if (name) p.nome = name; }
  }));
  (store.recuperacao?.records || []).forEach(r => {
    if (String(r.cipa || "") === oldId) { r.cipa = newRow.cipa || newId; if (name) r.nome = name; }
  });
}

function normalizeInput(store, type, input, existing) {
  const org = orgOf(store);
  const at = nowIso(input);
  const base = existing ? clone(existing) : {};
  delete base.sources; delete base.memberships;
  let row = { ...base, ...clone(input || {}), updatedAt: at };
  delete row.now;
  if (type === "countries") {
    row.name = clean(row.name); row.code = clean(row.code).toUpperCase();
    if (!row.name) throw new Error("Pais precisa de nome.");
  } else if (type === "seasons") {
    row.season = seasonClean(row.season || row.label);
    row.label = clean(row.label) || row.season;
    const country = org.countries.find(c => c.id === row.countryId) ||
      HandballOrganization.DEFAULT_COUNTRY;
    row.countryId = country.id; row.countryName = country.name;
    if (!/^\d{4}-\d{2}$/.test(row.season)) throw new Error("Epoca deve ser AAAA-AA, ex. 2026-27.");
  } else if (type === "clubs") {
    row.name = clean(row.name);
    const country = org.countries.find(c => c.id === row.countryId) ||
      HandballOrganization.DEFAULT_COUNTRY;
    row.countryId = country.id; row.countryCode = country.code || "";
    row.countryName = country.name;
    row.key = HandballIdentity.teamIdentityKey(row.name);
    if (!row.name) throw new Error("Clube precisa de nome.");
  } else if (type === "teams") {
    const club = org.clubs.find(c => c.id === row.clubId);
    if (!club) throw new Error("Equipa precisa de um clube existente.");
    row.clubName = club.name; row.clubKey = club.key ||
      HandballIdentity.teamIdentityKey(club.name);
    row.countryId = club.countryId; row.countryCode = club.countryCode || "";
    row.countryName = club.countryName;
    row.genero = normalizeGenero(row.genero || row.gender, row.escalao);
    if (!row.genero) throw new Error("Equipa precisa de genero explicito.");
    row.escalaoBase = escalaoBase(row.escalaoBase || row.escalao);
    if (!row.escalaoBase) throw new Error("Equipa precisa de escalao.");
    row.escalao = escalaoComGenero(row.escalaoBase, row.genero);
    row.generoLabel = generoLabel(row.genero);
    row.gender = row.genero;
    row.variant = clean(row.variant).toUpperCase();
    row.seasons = [...new Set((Array.isArray(row.seasons) ? row.seasons :
      String(row.seasons || "").split(/[,\s]+/)).map(seasonClean).filter(Boolean))];
    row.name = clean(row.name) || (club.name + " " + row.escalao +
      (row.variant ? " " + row.variant : "")).trim();
  } else if (type === "competitions") {
    row.name = clean(row.name); row.code = clean(row.code).toUpperCase();
    const country = org.countries.find(c => c.id === row.countryId) ||
      HandballOrganization.DEFAULT_COUNTRY;
    row.countryId = country.id; row.countryCode = country.code || "";
    row.countryName = country.name;
    row.season = seasonClean(row.season);
    row.seasonId = row.season ? "epoca:" + slug(country.code || country.name) + ":" + row.season : "";
    row.genero = normalizeGenero(row.genero || row.gender, row.escalao);
    row.escalaoBase = escalaoBase(row.escalaoBase || row.escalao);
    row.escalao = escalaoComGenero(row.escalaoBase, row.genero);
    const parsedComp = HandballOrganization.parseCompetition(row.name,
      { season: row.season, escalao: row.escalao, countryId: row.countryId,
        countryName: row.countryName, competitionCode: row.code });
    row.kind = parsedComp.kind; row.competitionKind = parsedComp.kind;
    row.stageKind = parsedComp.stageKind;
    if (parsedComp.kind === "taca") row.name = parsedComp.name;
    if (!row.code && parsedComp.code) row.code = parsedComp.code;
    if (!row.name || !row.season || !row.escalaoBase || !row.genero)
      throw new Error("Competicao precisa de nome, epoca, escalao e genero.");
  } else if (type === "phases") {
    const comp = org.competitions.find(c => c.id === row.competitionId);
    if (!comp) throw new Error("Etapa precisa de uma competicao existente.");
    const kind = comp.kind ||
      HandballOrganization.competitionKindFor(comp.name, comp.code);
    row.kind = kind; row.competitionKind = kind;
    row.competitionName = comp.name; row.competitionCode = comp.code || "";
    if (kind === "taca") {
      row.stageKind = "eliminatoria";
      const round = HandballOrganization.normalizeCupRound(
        row.eliminatoria || row.name || row.label);
      if (!round) throw new Error("Eliminatoria precisa de uma opcao: " +
        HandballOrganization.TACA_ELIMINATORIAS.map(r => r.label).join(", ") + ".");
      row.eliminatoria = round.label;
      row.eliminatoriaKey = round.key;
      row.eliminatoriaOrder = round.order;
      row.name = round.label; row.zone = ""; row.label = round.label;
    } else {
      row.stageKind = "fase-zona";
      row.eliminatoria = ""; row.eliminatoriaKey = "";
      row.eliminatoriaOrder = null;
      row.name = clean(row.name); row.zone = clean(row.zone);
      if (HandballOrganization.normalizeCupRound(row.name) ||
          HandballOrganization.normalizeCupRound(row.zone) ||
          /^eliminatorias$/i.test(row.name))
        throw new Error("Campeonato organiza-se por Fase/Zona, nao por eliminatoria.");
      row.label = clean(row.label) ||
        [row.name, row.zone].filter(Boolean).join(" · ");
      if (!row.label) throw new Error("Fase/Zona precisa de fase ou zona.");
    }
    row.countryId = comp.countryId; row.countryName = comp.countryName;
    row.season = comp.season; row.escalao = comp.escalao;
    row.escalaoBase = comp.escalaoBase; row.genero = comp.genero;
  } else if (type === "escaloes") {
    row.genero = normalizeGenero(row.genero || row.gender, row.label);
    row.escalaoBase = escalaoBase(row.escalaoBase || row.label);
    row.label = escalaoComGenero(row.escalaoBase, row.genero);
    row.generoLabel = generoLabel(row.genero);
    if (!row.escalaoBase || !row.genero)
      throw new Error("Escalao precisa de base e genero.");
  } else if (type === "athletes") {
    row.nome = stripAccentsName(row.nome || row.nomeCurto);
    row.nomeCurto = stripAccentsName(row.nomeCurto || row.nome);
    row.cipa = clean(row.cipa);
    row.anoNascimento = row.anoNascimento ? String(row.anoNascimento).slice(0, 4) : "";
    row.genero = normalizeGenero(row.genero || row.gender, "");
    row.posicao = clean(row.posicao);
    if (row.posicao) row.posicaoOrigem = "manual";
    if (!row.nomeCurto) throw new Error("Atleta precisa de nome.");
    if (row.anoNascimento && !/^\d{4}$/.test(row.anoNascimento))
      throw new Error("Ano de nascimento deve ter 4 digitos.");
  }
  if (!row.id) row.id = type === "athletes"
    ? (row.cipa || "manual-atleta:" + slug(row.nomeCurto) + ":" +
      Date.now().toString(36) + Math.random().toString(36).slice(2, 7))
    : uid(type, databaseLabel(type, row));
  if (type === "athletes" && row.cipa) row.id = row.cipa;
  row.aliases = [...new Set([...(existing?.aliases || []), ...(row.aliases || []),
    existing?.name, existing?.label].filter(Boolean))];
  if (type === "clubs" && existing?.key) row.key = existing.key;
  row.identityKeys = [...new Set([...(existing?.identityKeys || []),
    ...(existing ? identityOf(type, existing) : []), ...identityOf(type, row)])]
    .filter(k => k && !k.includes("undefined") && !k.endsWith("por-definir"));
  return row;
}

export function upsertDatabaseEntity(store, type, input, opts = {}) {
  if (!DATABASE_TYPES[type]) throw new Error("Tipo de entidade invalido.");
  ensureDatabaseRegistry(store);
  const existing = input?.id ? getDatabaseEntity(store, type, input.id) : null;
  const row = normalizeInput(store, type, input, existing);
  const dup = duplicate(store, type, row, existing?.id || row.id);
  if (dup) throw new Error("Duplicado: ja existe " + databaseLabel(type, dup) +
    ". Edita ou funde com esse registo.");
  if (type === "athletes" && row.cipa && store.atletas[row.cipa] &&
      String(existing?.id || "") !== row.cipa)
    throw new Error("Duplicado: CIPA ja existe noutra atleta.");
  const snapshot = databaseSnapshot(store);
  if (type === "athletes") {
    const memberships = Array.isArray(input.memberships) ? input.memberships : null;
    const oldId = existing?.id || row.id;
    const athlete = { ...(existing || {}), ...row };
    delete athlete.memberships; delete athlete.identityKeys;
    athlete.id = row.id;
    if (String(oldId) !== String(row.id)) delete store.atletas[oldId];
    store.atletas[row.id] = athlete;
    delete store.deletedAtletas[row.id];
    if (row.cipa) delete store.deletedAtletas[row.cipa];
    if (existing && String(oldId) !== String(row.id))
      store.deletedAtletas[oldId] = new Date().toISOString();
    if (memberships) setAthleteMemberships(store, row, memberships);
    if (existing) replaceAthleteRefs(store, existing, row);
    delete store.deletedAtletas[row.id];
    if (row.cipa) delete store.deletedAtletas[row.cipa];
  } else {
    const manual = store.organizacao.manual[type];
    const ix = manual.findIndex(r => String(r.id) === String(row.id));
    if (ix >= 0) manual[ix] = row; else manual.push(row);
    // Recriar/editar depois de apagar e decisao nova: limpa tombstone igual.
    const deleted = store.organizacao.deleted[type] || {};
    Object.entries(deleted).forEach(([id, tomb]) => {
      if (id === row.id || (tomb.keys || []).some(k => row.identityKeys.includes(k)))
        delete deleted[id];
    });
    store.organizacao.deleted[type] = deleted;
    if (type === "competitions" && Array.isArray(input.participations)) {
      const orgNow = orgOf(store);
      const rows = input.participations.map(part => {
        const team = orgNow.teams.find(t => t.id === part.teamEntityId);
        const phase = orgNow.phases.find(ph => ph.id === part.phaseId &&
          ph.competitionId === row.id);
        if (!team || !phase)
          throw new Error("Participacao precisa de equipa e etapa desta competicao.");
        return { id: "participacao:manual:" + slug(team.id) + ":" + slug(phase.id),
          countryId: row.countryId, countryName: row.countryName,
          season: row.season, seasonId: row.seasonId, clubId: team.clubId,
          clubName: team.clubName, teamEntityId: team.id,
          teamEntityName: team.name, escalao: row.escalao,
          escalaoBase: row.escalaoBase, genero: row.genero, gender: row.genero,
          competitionId: row.id, competitionCode: row.code || "",
          competitionName: row.name, phaseId: phase.id,
          phaseName: phase.name || "", zone: phase.zone || "",
          phaseLabel: phase.label || "", kind: phase.kind || row.kind || "",
          competitionKind: phase.kind || row.kind || "",
          stageKind: phase.stageKind || row.stageKind || "",
          eliminatoria: phase.eliminatoria || "",
          eliminatoriaOrder: phase.eliminatoriaOrder ?? null,
          updatedAt: new Date().toISOString() };
      });
      store.organizacao.manual.participations =
        store.organizacao.manual.participations.filter(r => r.competitionId !== row.id);
      store.organizacao.manual.participations.push(...rows);
    }
    if (existing) replaceRefs(store, type, existing, row);
    if (type === "teams") {
      syncTeamCatalog(store, row);
      if (Array.isArray(input.rosterRows))
        setTeamRosterRows(store, row.id, input.rosterRows, opts);
    }
    if (type === "competitions" && !existing && row.kind !== "taca") {
      // Campeonato novo nasce com Fase/Zona por definir editavel.
      // Taca nao nasce com eliminatorias inventadas: escolhem-se as
      // opcoes ordenadas ao criar cada eliminatoria/jogo.
      const phase = normalizeInput(store, "phases",
        { competitionId: row.id, name: "Fase/Zona por definir", label: "Fase/Zona por definir" }, null);
      store.organizacao.manual.phases.push(phase);
    }
  }
  audit(store, existing ? "editar" : "criar", type, row, {}, opts);
  HandballOrganization.applyOrganization(store);
  return { row: getDatabaseEntity(store, type, row.id) || row, snapshot,
    created: !existing };
}
function syncTeamCatalog(store, team) {
  store.equipas = Array.isArray(store.equipas) ? store.equipas : [];
  const seasons = team.seasons?.length ? team.seasons : [""];
  seasons.forEach(season => {
    let rec = store.equipas.find(t => t.teamEntityId === team.id &&
      seasonClean(t.season) === season);
    if (!rec) { rec = {}; store.equipas.push(rec); }
    Object.assign(rec, { name: team.clubName, clubId: team.clubId,
      clubName: team.clubName, teamEntityId: team.id, teamEntityName: team.name,
      escalao: team.escalao, escalaoBase: team.escalaoBase, genero: team.genero,
      gender: team.genero, variant: team.variant, countryId: team.countryId,
      countryCode: team.countryCode, countryName: team.countryName, season,
      competition: rec.competition || "" });
  });
}
const membershipKeyOf = m => [String(m?.cipa || m?.athleteId || ""),
  m?.teamEntityId || "", seasonClean(m?.season || m?.epoca || "")].join("|");
const inscricaoKeyOf = r => [r?.epoca || r?.season || "",
  r?.teamEntityId || "", r?.escalao || "", r?.equipa || r?.clubName || ""].join("|");
function membershipRow(athlete, team, m, at) {
  return { id: "membership:" + slug(athlete.id) + ":" + slug(team.id) + ":" +
    (seasonClean(m.season) || "sem-epoca"), cipa: String(athlete.id),
    clubId: team.clubId, clubName: team.clubName, teamEntityId: team.id,
    teamEntityName: team.name, escalao: team.escalao,
    escalaoBase: team.escalaoBase, genero: team.genero, gender: team.genero,
    season: seasonClean(m.season),
    numero: m.numero === "" || m.numero == null ? null : Number(m.numero),
    posicao: clean(m.posicao), nome: athlete.nomeCurto || athlete.nome || "",
    updatedAt: at };
}
function tombstoneMembership(store, row, at) {
  const org = ensureDatabaseRegistry(store);
  org.deleted.memberships = org.deleted.memberships || {};
  org.deleted.memberships[row.id] = { id: row.id, type: "memberships",
    label: (row.nome || row.cipa) + " · " + (row.teamEntityName || row.teamEntityId) +
      (row.season ? " · " + row.season : ""),
    keys: identityOf("memberships", row), mergedInto: "",
    deletedAt: at, actor: "Andre" };
  org.manual.memberships = org.manual.memberships.filter(m =>
    membershipKeyOf(m) !== membershipKeyOf(row));
}
function clearMembershipTombstone(store, row) {
  const deleted = ensureDatabaseRegistry(store).deleted.memberships || {};
  const keys = new Set(identityOf("memberships", row));
  Object.entries(deleted).forEach(([id, tomb]) => {
    if (id === row.id || (tomb.keys || []).some(k => keys.has(String(k))))
      delete deleted[id];
  });
}
function syncAthleteInscricao(store, row, present, at) {
  const a = store.atletas[row.cipa];
  if (!a) return;
  const same = r => seasonClean(r.epoca || r.season) === row.season &&
    ((r.teamEntityId && r.teamEntityId === row.teamEntityId) ||
     (!r.teamEntityId && normalizeEscalao(r.escalao) === normalizeEscalao(row.escalao) &&
      HandballIdentity.sameTeamIdentity(r.equipa || "", row.clubName || "")));
  const removed = (a.inscricoesRemovidas || []).filter(r => !same(r));
  a.inscricoes = (a.inscricoes || []).filter(r => !same(r));
  if (present) {
    a.inscricoes.push({ equipa: row.clubName, escalao: row.escalao,
      epoca: row.season, numero: row.numero, posicao: row.posicao,
      teamEntityId: row.teamEntityId, clubId: row.clubId, atualizadaEm: at });
  } else {
    removed.push({ epoca: row.season, escalao: row.escalao,
      equipa: row.clubName, numero: row.numero ?? "",
      teamEntityId: row.teamEntityId, removidaEm: at });
  }
  a.inscricoesRemovidas = removed;
  a.updatedAt = at;
}
export function setAthleteMemberships(store, athlete, memberships, opts = {}) {
  const org = orgOf(store);
  const at = nowIso(opts);
  const before = (org.memberships || []).filter(m =>
    String(m.cipa) === String(athlete.id));
  const rows = (memberships || []).map(m => {
    const team = org.teams.find(t => t.id === m.teamEntityId);
    if (!team) throw new Error("Ligacao de atleta com equipa inexistente.");
    if (!seasonClean(m.season))
      throw new Error("Cada ligacao precisa de epoca (AAAA-AA).");
    return membershipRow(athlete, team, m, at);
  });
  const keys = rows.map(membershipKeyOf);
  if (new Set(keys).size !== keys.length)
    throw new Error("Ligacao duplicada para a mesma equipa e epoca.");
  const manual = store.organizacao.manual.memberships;
  for (let i = manual.length - 1; i >= 0; i--)
    if (String(manual[i].cipa) === String(athlete.id)) manual.splice(i, 1);
  manual.push(...rows);
  rows.forEach(row => {
    clearMembershipTombstone(store, row);
    syncAthleteInscricao(store, row, true, at);
  });
  before.filter(m => !keys.includes(membershipKeyOf(m))).forEach(row => {
    tombstoneMembership(store, row, at);
    syncAthleteInscricao(store, row, false, at);
  });
  return rows;
}
function athleteForRosterRow(store, team, input, at) {
  const athleteId = clean(input.athleteId || input.cipa);
  if (athleteId && store.atletas[athleteId] &&
      !(store.deletedAtletas || {})[athleteId])
    return { ...store.atletas[athleteId], id: athleteId };
  const fresh = input.newAthlete || {};
  const nomeCurto = stripAccentsName(fresh.nomeCurto || fresh.nome || input.nome);
  const cipa = clean(fresh.cipa || (athleteId && !store.atletas[athleteId] ? athleteId : ""));
  if (!nomeCurto) throw new Error("Atleta inexistente no plantel.");
  if (cipa && store.atletas[cipa] && !(store.deletedAtletas || {})[cipa])
    return { ...store.atletas[cipa], id: cipa };
  const sameName = Object.entries(store.atletas || {}).filter(([id, a]) =>
    !(store.deletedAtletas || {})[id] &&
    HandballIdentity.athleteNameKey(a.nomeCurto || a.nome) ===
      HandballIdentity.athleteNameKey(nomeCurto));
  if (!cipa && sameName.length)
    throw new Error("Ja existe atleta com esse nome: escolhe a existente para nao duplicar.");
  const id = cipa || "manual-atleta:" + slug(nomeCurto) + ":" +
    Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const athlete = { id, cipa, nomeCurto, nome: stripAccentsName(fresh.nome || nomeCurto),
    anoNascimento: clean(fresh.anoNascimento), genero: team.genero || "",
    posicao: clean(input.posicao), inscricoes: [], updatedAt: at };
  store.atletas[id] = athlete;
  delete store.deletedAtletas[id];
  if (cipa) delete store.deletedAtletas[cipa];
  return athlete;
}
// Plantel directo da equipa: cada linha e uma ligacao atleta+equipa+epoca.
// Remover uma linha apaga so essa ligacao; outras equipas/escaloes ficam.
export function setTeamRosterRows(store, teamId, rosterRows, opts = {}) {
  const org = orgOf(store);
  const team = org.teams.find(t => t.id === teamId);
  if (!team) throw new Error("Equipa inexistente para editar plantel.");
  const at = nowIso(opts);
  const before = (org.memberships || []).filter(m => m.teamEntityId === teamId);
  const desired = [];
  (rosterRows || []).forEach(input => {
    if (!input || (!input.athleteId && !input.cipa &&
        !clean(input.newAthlete?.nomeCurto || input.newAthlete?.nome || input.nome)))
      return;
    if (!seasonClean(input.season))
      throw new Error("Cada atleta do plantel precisa de epoca (AAAA-AA).");
    const athlete = athleteForRosterRow(store, team, input, at);
    desired.push(membershipRow(athlete, team, input, at));
  });
  const keys = desired.map(membershipKeyOf);
  if (new Set(keys).size !== keys.length)
    throw new Error("Atleta duplicada no plantel da mesma equipa e epoca.");
  const numbers = desired.filter(r => r.numero != null)
    .map(r => r.season + "|" + r.numero);
  if (new Set(numbers).size !== numbers.length)
    throw new Error("Numero duplicado no plantel da mesma equipa e epoca.");
  const manual = store.organizacao.manual.memberships;
  for (let i = manual.length - 1; i >= 0; i--)
    if (manual[i].teamEntityId === teamId) manual.splice(i, 1);
  manual.push(...desired);
  desired.forEach(row => {
    clearMembershipTombstone(store, row);
    syncAthleteInscricao(store, row, true, at);
  });
  before.filter(m => !keys.includes(membershipKeyOf(m))).forEach(row => {
    tombstoneMembership(store, row, at);
    syncAthleteInscricao(store, row, false, at);
  });
  audit(store, "editar-plantel", "teams", team,
    { impact: { memberships: desired.length } }, opts);
  HandballOrganization.applyOrganization(store);
  return desired;
}

function tombstone(store, type, row, mergedInto, opts) {
  const org = ensureDatabaseRegistry(store);
  org.deleted[type] = org.deleted[type] || {};
  org.deleted[type][row.id] = { id: row.id, type, label: databaseLabel(type, row),
    keys: identityOf(type, row), mergedInto: mergedInto || "",
    deletedAt: nowIso(opts), actor: "Andre" };
  if (Array.isArray(org.manual[type]))
    org.manual[type] = org.manual[type].filter(r => String(r.id) !== String(row.id));
}
function cascadeDelete(store, type, row) {
  const hit = rec => matches(store, type, row, rec);
  if (type === "athletes") {
    const id = String(row.id);
    (store.games || []).forEach(g => {
      g.events = (g.events || []).filter(e => String(e.cipa || "") !== id);
      Object.keys(g.rosters || {}).forEach(k => {
        g.rosters[k] = (g.rosters[k] || []).filter(p =>
          !(Array.isArray(p) && String(p[2] || "") === id));
      });
    });
    gestaoCollections.forEach(k => (store.gestao?.[k] || []).forEach(r => {
      ["participants", "atletas"].forEach(f => {
        if (Array.isArray(r[f])) r[f] = r[f].filter(p => String(p.cipa || "") !== id);
      });
    }));
    (store.treinos || []).forEach(s => {
      s.presencas = (s.presencas || []).filter(p => String(p.cipa || "") !== id);
    });
    if (store.recuperacao?.records) store.recuperacao.records =
      store.recuperacao.records.filter(r => String(r.cipa || "") !== id);
    Object.values(store.fap?.escaloes || {}).forEach(esc =>
      (esc.equipas || []).forEach(t => {
        t.plantel = (t.plantel || []).filter(p => String(p.cipa || "") !== id);
      }));
    [store.gestao, store.posjogo, store.playbook, store.coachOs]
      .forEach(root => walkObjects(root, obj => {
        if (String(obj.cipa || "") === id) { obj.cipa = ""; if ("nome" in obj) obj.nome = ""; }
        if (String(obj.athleteCipa || "") === id) {
          obj.athleteCipa = ""; if ("athleteName" in obj) obj.athleteName = "";
        }
      }));
    delete store.atletas[id];
    store.deletedAtletas[id] = new Date().toISOString();
    if (row.cipa) store.deletedAtletas[row.cipa] = store.deletedAtletas[id];
    store.organizacao.manual.memberships =
      store.organizacao.manual.memberships.filter(m => String(m.cipa) !== id);
    return;
  }
  store.deletedGames = store.deletedGames || {};
  store.games = (store.games || []).filter(g => {
    if (!hit(g)) return true;
    if (g.id) store.deletedGames[g.id] = new Date().toISOString();
    return false;
  });
  if (store.posjogo?.games) {
    store.posjogo.deletedGames = store.posjogo.deletedGames || {};
    Object.keys(store.posjogo.games).forEach(gameId => {
      if (store.deletedGames[gameId]) {
        store.posjogo.deletedGames[gameId] = store.deletedGames[gameId];
        delete store.posjogo.games[gameId];
      }
    });
  }
  store.equipas = (store.equipas || []).filter(r => !hit(r));
  store.deletedTreinos = store.deletedTreinos || {};
  store.treinos = (store.treinos || []).filter(r => {
    if (!hit(r)) return true;
    if (r.id) store.deletedTreinos[r.id] = new Date().toISOString();
    return false;
  });
  gestaoCollections.forEach(k => {
    if (!Array.isArray(store.gestao?.[k])) return;
    store.gestao.deletedRecords = store.gestao.deletedRecords || {};
    store.gestao[k] = store.gestao[k].filter(r => {
      if (!hit(r)) return true;
      if (r.id) store.gestao.deletedRecords[k + ":" + r.id] = new Date().toISOString();
      return false;
    });
  });
  if (store.gestao?.events) {
    store.gestao.deletedEvents = store.gestao.deletedEvents || {};
    store.gestao.events = store.gestao.events.filter(r => {
      if (!hit(r)) return true;
      if (r.id) store.gestao.deletedEvents[r.id] = new Date().toISOString();
      return false;
    });
  }
  if (store.playbook?.plays) {
    store.playbook.deletedPlays = store.playbook.deletedPlays || {};
    store.playbook.plays = store.playbook.plays.filter(r => {
      if (!hit(r)) return true;
      if (r.id) store.playbook.deletedPlays[r.id] = new Date().toISOString();
      return false;
    });
  }
  if (store.recuperacao?.records) {
    store.recuperacao.deletedRecords = store.recuperacao.deletedRecords || {};
    store.recuperacao.records = store.recuperacao.records.filter(r => {
      if (!hit(r)) return true;
      if (r.id) store.recuperacao.deletedRecords[r.id] = new Date().toISOString();
      return false;
    });
  }
  Object.values(store.atletas || {}).forEach(a => {
    a.inscricoes = (a.inscricoes || []).filter(r => !hit(r));
  });
  if (store.fap?.escaloes) {
    Object.entries(store.fap.escaloes).forEach(([key, esc]) => {
      const escHit = (type === "escaloes" &&
        normalizeEscalao(esc.label || esc.escalao, key) === normalizeEscalao(row.label)) ||
        (type === "seasons" && seasonClean(esc.epoca || esc.season) === row.season) ||
        (type === "competitions" &&
          HandballIdentity.normalizeIdentityText(esc.competicao || "") ===
          HandballIdentity.normalizeIdentityText(row.code || row.name) &&
          seasonClean(esc.epoca || esc.season) === row.season);
      if (escHit) { esc.equipas = []; esc.calendario = []; esc.jogos = [];
        esc.classificacao = []; return; }
      if (type === "clubs" || type === "teams") {
        const target = type === "clubs" ? row.name : row.clubName;
        esc.equipas = (esc.equipas || []).filter(t =>
          !HandballIdentity.sameTeamIdentity(t.nome, target) ||
          (type === "teams" && normalizeEscalao(esc.label || esc.escalao) !==
            normalizeEscalao(row.escalao)));
        ["calendario", "jogos"].forEach(k => {
          esc[k] = (esc[k] || []).filter(g =>
            ![g.casa, g.fora, g.equipaCasa, g.equipaFora].some(v => v &&
              HandballIdentity.sameTeamIdentity(v, target)));
        });
      }
      if (type === "countries" && row.code && esc.paisCodigo === row.code) {
        esc.equipas = []; esc.calendario = []; esc.jogos = []; esc.classificacao = [];
      }
    });
  }
  if (type === "escaloes" && store.fap?.escaloes) {
    Object.entries(store.fap.escaloes).forEach(([key, esc]) => {
      if (normalizeEscalao(esc.label || esc.escalao, key) === normalizeEscalao(row.label))
        delete store.fap.escaloes[key];
    });
  }
  if (type === "seasons" && store.fap?.escaloes) {
    Object.values(store.fap.escaloes).forEach(esc => {
      if (seasonClean(esc.epoca || esc.season) === row.season) {
        esc.equipas = []; esc.calendario = []; esc.jogos = []; esc.classificacao = [];
      }
    });
  }
}
export function deleteDatabaseEntity(store, type, id, opts = {}) {
  if (!DATABASE_TYPES[type]) throw new Error("Tipo de entidade invalido.");
  ensureDatabaseRegistry(store);
  const impact = databaseImpact(store, type, id);
  const row = impact.row;
  const mode = opts.mode || "block";
  const snapshot = databaseSnapshot(store);
  if (mode === "block" && impact.total > 0) {
    const err = /** @type {Error & {impact?: any}} */ (new Error(
      "Apagamento bloqueado: " + impact.total +
      " dependencia(s). Escolhe reatribuir/fundir ou cascata explicita."));
    err.impact = impact;
    throw err;
  }
  if (mode === "merge") {
    const target = getDatabaseEntity(store, type, opts.targetId);
    if (!target || String(target.id) === String(id))
      throw new Error("Escolhe um destino diferente para reatribuir/fundir.");
    if (type === "athletes") {
      const merged = { ...clone(row), ...clone(target),
        inscricoes: [...(target.inscricoes || []), ...(row.inscricoes || [])] };
      store.atletas[target.id] = merged;
      delete store.atletas[row.id];
      store.deletedAtletas[row.id] = nowIso(opts);
      replaceAthleteRefs(store, row, target);
      const memberships = [...(target.memberships || []), ...(row.memberships || [])]
        .map(m => ({ teamEntityId: m.teamEntityId, season: m.season,
          numero: m.numero, posicao: m.posicao }));
      const seen = new Set();
      setAthleteMemberships(store, target, memberships.filter(m => {
        const k = m.teamEntityId + "|" + m.season;
        if (seen.has(k)) return false; seen.add(k); return true;
      }));
    } else {
      replaceRefs(store, type, row, target);
      tombstone(store, type, row, target.id, opts);
    }
    audit(store, "fundir", type, row, { mode, targetId: target.id, impact: impact.counts }, opts);
  } else if (mode === "cascade") {
    if (opts.confirmed !== true)
      throw new Error("Cascata exige dupla confirmacao explicita.");
    cascadeDelete(store, type, row);
    if (type !== "athletes") tombstone(store, type, row, "", opts);
    audit(store, "apagar-cascata", type, row, { mode, impact: impact.counts }, opts);
  } else if (mode === "block") {
    if (type === "athletes") {
      delete store.atletas[row.id];
      store.deletedAtletas[row.id] = nowIso(opts);
    } else tombstone(store, type, row, "", opts);
    audit(store, "apagar", type, row, { mode, impact: impact.counts }, opts);
  } else throw new Error("Modo de apagamento invalido.");
  HandballOrganization.applyOrganization(store);
  return { row, impact, snapshot, mode };
}
export const HandballDatabase = Object.freeze({ DATABASE_TYPES,
  ensureDatabaseRegistry, listDatabaseEntities, getDatabaseEntity,
  databaseLabel, databaseImpact, upsertDatabaseEntity, deleteDatabaseEntity,
  setAthleteMemberships, setTeamRosterRows, databaseSnapshot, restoreDatabaseSnapshot });
