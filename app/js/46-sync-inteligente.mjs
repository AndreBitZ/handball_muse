// @ts-check
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.183.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.183.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.183.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.183.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.183.0";

export const ANCESTRY_VERSION = 1;
export const SYNC_RELATIONS = Object.freeze({
  igual: "Igual", frente: "À frente", tras: "Atrás",
  divergente: "Divergente", conflito: "Conflito"
});
const COUNT_KEYS = ["games", "realGames", "testGames", "events", "realEvents",
  "atletas", "treinos", "equipas", "deletedGames", "deletedAtletas",
  "deletedTreinos", "fapEscaloes", "fapEquipas", "fapAtletas",
  "fapCalendario", "fapBoletins", "posjogoJogos", "posjogoCortes",
  "posjogoSelecoes", "posjogoCortesApagados", "posjogoSelecoesApagadas",
  "jogadas", "recuperacao", "coachOs", "gestao", "clubes",
  "equipasOrganizacao", "memberships"];
const VOLATILE = new Set(["updatedAt", "editadoEm", "createdAt",
  "parentUpdatedAt", "fieldUpdatedAt", "revision", "versionNo",
  "fieldVersions", "posicaoEditadaEm", "prefsUpdatedAt", "derivedKey",
  "derivedRevision", "clockStart", "clockElapsed", "clockHeartbeatAt"]);
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const text = (v, max = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const stamp = v => /^\d{4}-\d{2}-\d{2}T/.test(String(v || "")) ? String(v) : "";
const enc = v => encodeURIComponent(String(v ?? ""));
const dec = v => { try { return decodeURIComponent(String(v || "")); } catch (e) { return String(v || ""); } };
const canonical = v => HandballFragments.canonicalJson(v ?? null);
const same = (a, b) => canonical(a) === canonical(b);

export function sanitizeCounts(input) {
  const src = isObj(input) ? input : {}, out = {};
  COUNT_KEYS.forEach(k => { out[k] = Math.max(0, Math.floor(Number(src[k]) || 0)); });
  return out;
}
export function sanitizeAncestry(input) {
  if (!isObj(input) || !text(input.revisionId, 160)) return null;
  const ids = v => [...new Set((Array.isArray(v) ? v : [])
    .map(x => text(x, 160)).filter(Boolean))];
  return {
    version: ANCESTRY_VERSION,
    revisionId: text(input.revisionId, 160),
    parents: ids(input.parents).slice(0, 4),
    ancestors: ids(input.ancestors).slice(-1000),
    revision: Math.max(0, Math.floor(Number(input.revision) || 0)),
    deviceId: text(input.deviceId, 80), deviceName: text(input.deviceName, 60),
    role: input.role==="postgame" ? "principal" : ["live", "principal"].includes(input.role) ? input.role : null,
    appVersion: text(input.appVersion, 20) || null,
    at: stamp(input.at) || null,
    contentChecksum: /^[0-9a-f]{64}$/.test(String(input.contentChecksum || ""))
      ? String(input.contentChecksum) : null,
    counts: sanitizeCounts(input.counts)
  };
}
export function legacyAncestry(revision, checksum, writer, counts) {
  const rev = Math.max(0, Math.floor(Number(revision) || 0));
  if (!rev) return null;
  const suffix = String(checksum || "sem-checksum").replace(/[^a-z0-9]/gi, "").slice(0, 16) || "sem-checksum";
  return sanitizeAncestry({
    revisionId: "legado-r" + rev + "-" + suffix, parents: [], ancestors: [],
    revision: rev, deviceId: writer?.deviceId || "", deviceName: writer?.deviceName || "",
    role: writer?.role || null, appVersion: writer?.appVersion || null,
    at: writer?.at || null, contentChecksum: null, counts: counts || {}
  });
}
export function ancestryFromRemote(remote, manifest) {
  const direct = sanitizeAncestry(remote?.ancestry) ||
    sanitizeAncestry(manifest?.ancestry);
  if (direct) return direct;
  if (!remote && !manifest) return null;
  return legacyAncestry(remote?.revision || manifest?.revision,
    manifest?.checksum || remote?.manifestChecksum || remote?.checksum,
    manifest?.lastWriter || remote?.lastWriter, null);
}
export const isAncestorId = (id, ancestry) => !!id && !!ancestry &&
  (ancestry.revisionId === id || ancestry.parents.includes(id) ||
   ancestry.ancestors.includes(id));
export function externalLegacyParent(remoteHead) {
  const remote = sanitizeAncestry(remoteHead);
  if (!remote) return 0;
  return Math.max(0, ...[...remote.parents, ...remote.ancestors]
    .map(id => /^legado-r(\d+)-/.exec(String(id))?.[1] || 0)
    .map(Number).filter(n => n > 0 && n < remote.revision));
}
export function isLegacyDescendantOfKnown(remoteHead, knownRevision) {
  const remote = sanitizeAncestry(remoteHead);
  const known = Math.max(0, Math.floor(Number(knownRevision) || 0));
  return !!remote && known < remote.revision && externalLegacyParent(remote) > 0;
}
export function classifyAncestry(input) {
  const o = input || {}, local = sanitizeAncestry(o.localHead),
    remote = sanitizeAncestry(o.remoteHead);
  const dirty = !!o.localDirty, known = Math.max(0, Number(o.knownRevision) || 0);
  const out = (relation, reason, proven, extra) => ({ relation,
    label: SYNC_RELATIONS[relation], reason, proven: !!proven, ...(extra || {}),
    localHead: local, remoteHead: remote,
    commonAncestor: local && remote
      ? [local.revisionId, ...local.ancestors].find(id => isAncestorId(id, remote)) || null
      : null });
  if (!remote) return out(o.localHasData ? "frente" : "igual",
    o.localHasData ? "Drive ainda sem esta base; este aparelho avanca." :
      "Sem base na Drive e sem dados locais por publicar.");
  if (local && local.revisionId === remote.revisionId)
    return out(dirty ? "frente" : "igual", dirty
      ? "Este aparelho descende da revisao da Drive e tem alteracoes por publicar."
      : "Este aparelho e a Drive estao na mesma revisao.", true);
  if (local && isAncestorId(local.revisionId, remote))
    return out(dirty ? "divergente" : "tras", dirty
      ? "A Drive avancou desde a base comum e este aparelho tambem tem alteracoes offline."
      : "A Drive descende da revisao deste aparelho; descarregar e substituir a copia local.", true);
  if (local && isAncestorId(remote.revisionId, local))
    return out("frente", "Este aparelho descende da revisao da Drive; publicar avanca/substitui a Drive.", true);
  if (isLegacyDescendantOfKnown(remote, known) &&
      (!local || local.revision < remote.revision))
    return out(dirty ? "divergente" : "tras",
      dirty ? "A Drive e descendente externo provado de revisao legada (migracao) e este aparelho tem registos/metadados locais por publicar: adoptar jogos/eventos da Drive e fundir os locais, sem conflitos evento a evento."
        : "A Drive e descendente externo provado de revisao legada (migracao); descarregar e substituir a copia local.",
      true, { externalDescendant: true });
  if (local && remote)
    return out("divergente", "Nenhuma revisao descende da outra; fundir por registos desde a base comum.", !!o.hasBase);
  if (o.firstConnection && !o.localHasData && !dirty)
    return out("tras", "Primeira ligacao sem dados locais: adoptar a base da Drive.");
  if (remote.revision > known)
    return out(dirty ? "divergente" : "tras", dirty
      ? "Base antiga sem ascendencia: Drive avancou e este aparelho tem alteracoes; comparar registos."
      : "Base antiga sem ascendencia: Drive esta a frente da revisao conhecida.");
  if (remote.revision === known)
    return out(dirty ? "frente" : "igual", dirty
      ? "Base antiga sem ascendencia: alteracoes locais sobre a revisao conhecida."
      : "Base antiga sem ascendencia: revisao conhecida igual a da Drive.");
  return out(dirty ? "divergente" : "frente",
    "A revisao da Drive e anterior a conhecida; tratar como restauro/ramo e nao perder registos.");
}
function randomSuffix() {
  try {
    if (globalThis.crypto?.randomUUID)
      return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  } catch (e) {}
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
export function makeAncestry(input) {
  const o = input || {}, parents = [...new Set((o.parents || [])
    .map(x => sanitizeAncestry(x)).filter(Boolean))];
  const parentIds = parents.map(p => p.revisionId);
  const ancestors = [...new Set(parents.flatMap(p =>
    [...p.ancestors, p.revisionId]))].slice(-1000);
  const revision = Math.max(1, Math.floor(Number(o.revision) || 1));
  const device = text(o.deviceId, 80);
  return sanitizeAncestry({
    revisionId: "r" + revision + "-" + (device.slice(-8) || "aparelho") + "-" +
      String(o.contentChecksum || "").slice(0, 10) + "-" + randomSuffix(),
    parents: parentIds, ancestors, revision,
    deviceId: device, deviceName: o.deviceName || "", role: o.role || null,
    appVersion: o.appVersion || null, at: o.at || new Date().toISOString(),
    contentChecksum: o.contentChecksum || null, counts: o.counts || {}
  });
}
export function ancestryText(state) {
  if (!state) return "Sincronizacao inteligente: estado por verificar.";
  const head = state.remoteHead || state.localHead;
  const parents = head?.parents?.length ? head.parents.join(", ") : "sem pai registado";
  const counts = head?.counts || state.counts || {};
  return "Sincronizacao inteligente: " + (state.label || SYNC_RELATIONS[state.relation] || state.relation) +
    (state.reason ? " — " + state.reason : "") +
    (head ? " Revisao " + head.revision + " (" + head.revisionId + "), pai(s): " + parents +
      ", aparelho " + (head.deviceName || head.deviceId || "por registar") +
      ", checksum " + String(head.contentChecksum || "por registar").slice(0, 12) +
      ", contagens " + (counts.realGames || 0) + " jogo(s)/" +
      (counts.realEvents || 0) + " evento(s)/" + (counts.atletas || 0) + " atleta(s)." : "");
}

function sanitizeAthletes(atletas, deleted) {
  const out = {};
  Object.entries(isObj(atletas) ? atletas : {}).forEach(([cipa, raw]) => {
    if (deleted?.[cipa] || !isObj(raw)) return;
    const a = clone(raw);
    if (a.posicaoOrigem === "zerozero") {
      delete a.posicao; delete a.posicaoOrigem; delete a.posicaoEditadaEm;
    }
    delete a.posicaoZerozero; delete a.organizacao; delete a.gestao;
    if (a.dataNascimento) {
      a.anoNascimento = a.anoNascimento || String(a.dataNascimento).slice(0, 4);
      delete a.dataNascimento;
    }
    out[cipa] = a;
  });
  return out;
}
export function syncableStore(input) {
  const src = isObj(input) ? input : {};
  const deletedGames = clone(src.deletedGames || {});
  const deletedTreinos = clone(src.deletedTreinos || {});
  const deletedAtletas = clone(src.deletedAtletas || {});
  const games = (Array.isArray(src.games) ? src.games : [])
    .filter(g => g && g.id && !g.teste && Array.isArray(g.events))
    .map(raw => {
      const g = clone(raw);
      delete g.derivedKey; delete g.derivedRevision; delete g.videoLocal;
      delete g.videoUrl; delete g.videoOffsets; delete g.videoOffsetSeconds;
      return g;
    });
  const atletas = sanitizeAthletes(src.atletas, deletedAtletas);
  const posjogo = HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(src.posjogo, src.games || []),
    { deletedGames, deletedAtletas,
      athleteNames: Object.fromEntries(Object.keys(deletedAtletas).map(cipa =>
        [cipa, [(src.atletas || {})[cipa]?.nome,
          (src.atletas || {})[cipa]?.nomeCompleto].filter(Boolean)])) });
  const coachOs = HandballCoachCoverage.normalizeCoachOsPrefs(src.coachOs);
  delete coachOs.organizacao;
  const org = isObj(src.organizacao) ? src.organizacao : {};
  return {
    games, current: null, minhaEquipa: src.minhaEquipa || "",
    equipas: clone(src.equipas || []), atletas, fap: null,
    treinos: clone(src.treinos || []), deletedGames, deletedTreinos,
    deletedAtletas, posjogo,
    playbook: HandballPlaybook.normalizePlaybook(src.playbook),
    recuperacao: HandballRecovery.normalizeRecovery(src.recuperacao),
    coachOs, gestao: HandballGestao.normalizeGestao(src.gestao),
    organizacao: {
      version: org.version || HandballOrganization.ORGANIZATION_VERSION,
      countries: [], seasons: [], clubs: [], teams: [], memberships: [],
      competitions: [], phases: [], participations: [], escaloes: [],
      manual: clone(org.manual || HandballOrganization.emptyManualOrganization()),
      deleted: clone(org.deleted || {}), audit: clone(org.audit || []),
      fapTeams: [], counts: {}
    },
    fastModeDefault: !!src.fastModeDefault,
    focusModeEnabled: src.focusModeEnabled === undefined ? undefined : !!src.focusModeEnabled,
    goalZoneEnabled: !!src.goalZoneEnabled, goalZoneMode: src.goalZoneMode || "opcional",
    liveRosterMode: src.liveRosterModeExplicit===true&&src.liveRosterMode==="ambos"?"ambos":"foco-posse",
    liveRosterModeExplicit: src.liveRosterModeExplicit===true, playEnabled: !!src.playEnabled,
    plays: clone(src.plays || []), voiceEnabled: src.voiceEnabled === true,
    photosSenior: src.photosSenior !== false, photosYouth: !!src.photosYouth,
    dashboardTiles: clone(Array.isArray(src.dashboardTiles) ? src.dashboardTiles :
      ["base", "atletas", "ultimo-jogo", "sincronizacao"]),
    prefsUpdatedAt: src.prefsUpdatedAt || null
  };
}

function stripped(value) {
  if (Array.isArray(value)) return value.map(stripped);
  if (!isObj(value)) return value;
  const out = {};
  Object.entries(value).forEach(([k, v]) => {
    if (!VOLATILE.has(k) && v !== undefined) out[k] = stripped(v);
  });
  return out;
}
const recordHash = rec => rec.deletedAt !== null && rec.value === null
  ? "apagado" : canonical(stripped(rec.value));
function addRecord(map, domain, id, label, value, opts = {}) {
  const key = domain + ":" + enc(id);
  const rec = { key, domain, id: String(id), label: text(label, 180) || domain,
    value: value === null ? null : clone(value),
    deletedAt: value === null ? (opts.deletedAt || "") : null,
    parentKey: opts.parentKey || null,
    writableKind: opts.writableKind || domain,
    scope: opts.scope || "", group: opts.group || null,
    descriptor: opts.descriptor || {} };
  rec.hash = recordHash(rec);
  map.set(key, rec);
  return rec;
}
const gameLabel = g => [g?.season, g?.escalao, g?.teamName, "x", g?.oppName,
  g?.date].filter(Boolean).join(" · ") || "Jogo";
const athleteLabel = (a, cipa) => {
  const link = (a?.inscricoes || [])[0] || {};
  return "Atleta " + [link.numero ?? a?.numero, a?.nomeCurto || a?.nome || "sem nome"]
    .filter(x => x !== undefined && x !== null && x !== "").join(" ");
};
export function extractRecords(input) {
  const store = syncableStore(input), map = new Map();
  const deletedGames = store.deletedGames || {};
  (store.games || []).forEach(g => {
    const shell = { ...g };
    ["events", "lineupStints", "deletedEventIds", "videoUrl", "videoOffsets",
      "videoOffsetSeconds", "videoLocal", "derivedKey", "derivedRevision",
      "clockStart", "clockElapsed", "clockHeartbeatAt", "fastMode",
      "focusPlayer"].forEach(k => delete shell[k]);
    const parent = addRecord(map, "jogo", g.id, gameLabel(g), shell,
      { writableKind: "jogo", scope: [g.season, g.escalao].join(" · ") });
    const deletedIds = new Set(g.deletedEventIds || []);
    (g.events || []).forEach(e => {
      if (!e?.id) return; // legado sem ID: merge por multiplicidade existente
      const label = gameLabel(g) + " · evento " +
        [e.parte ? e.parte + ".a parte" : "", e.t != null ? Math.floor(e.t / 60) + "'" : "",
          e.numero, e.jogadora, e.resultado, e.tipo, e.zona].filter(Boolean).join(" ");
      if (deletedIds.has(e.id))
        addRecord(map, "evento", g.id + "|" + e.id, label, null,
          { parentKey: parent.key, writableKind: "jogo", descriptor: { gameId: g.id, eventId: e.id } });
      else addRecord(map, "evento", g.id + "|" + e.id, label, e,
        { parentKey: parent.key, writableKind: "jogo", descriptor: { gameId: g.id, eventId: e.id } });
    });
    deletedIds.forEach(id => {
      const key = "evento:" + enc(g.id + "|" + id);
      if (!map.has(key)) addRecord(map, "evento", g.id + "|" + id,
        gameLabel(g) + " · evento apagado", null,
        { parentKey: parent.key, writableKind: "jogo", descriptor: { gameId: g.id, eventId: id } });
    });
    (g.lineupStints || []).forEach((s, i) => {
      const id = s.id || [s.equipa, s.inicio, [...(s.jogadoras || [])].sort().join(",")].join("|");
      addRecord(map, "stint", g.id + "|" + id,
        gameLabel(g) + " · sete em campo " + (s.equipa || ""), s,
        { parentKey: parent.key, writableKind: "jogo", descriptor: { gameId: g.id, stintId: id, index: i } });
    });
  });
  Object.entries(deletedGames).forEach(([id, when]) => {
    if (!(store.games || []).some(g => g.id === id))
      addRecord(map, "jogo", id, "Jogo apagado", null,
        { deletedAt: stamp(when), writableKind: "jogo" });
  });

  Object.entries(store.atletas || {}).forEach(([cipa, a]) => {
    const core = { ...a };
    ["inscricoes", "inscricoesRemovidas", "perfilNotas", "objectivos"]
      .forEach(k => delete core[k]);
    const parent = addRecord(map, "atleta", cipa, athleteLabel(a, cipa), core,
      { writableKind: "atletas", descriptor: { cipa } });
    const linkKey = i => [i.epoca || "", i.teamEntityId ||
      ((i.escalao || "") + "|" + (i.equipa || ""))].join("|");
    (a.inscricoes || []).forEach(i => addRecord(map, "inscricao",
      cipa + "|" + linkKey(i),
      athleteLabel(a, cipa) + " · ligacao " + [i.epoca, i.escalao, i.equipa].filter(Boolean).join(" · "),
      i, { parentKey: parent.key, writableKind: "atletas",
        descriptor: { cipa, linkKey: linkKey(i) } }));
    (a.inscricoesRemovidas || []).forEach(i => {
      const key = "inscricao:" + enc(cipa + "|" + linkKey(i));
      const live = map.get(key);
      if (!live || String(live.value?.atualizadaEm || "") <= String(i.removidaEm || ""))
        addRecord(map, "inscricao", cipa + "|" + linkKey(i),
          athleteLabel(a, cipa) + " · ligacao removida", null,
          { deletedAt: stamp(i.removidaEm), parentKey: parent.key,
            writableKind: "atletas", descriptor: { cipa, linkKey: linkKey(i), removed: clone(i) } });
    });
    Object.entries(isObj(a.perfilNotas) ? a.perfilNotas : {}).forEach(([k, v]) =>
      addRecord(map, "atleta-nota", cipa + "|" + k,
        athleteLabel(a, cipa) + " · nota " + k, v,
        { parentKey: parent.key, writableKind: "atletas", descriptor: { cipa, noteKey: k } }));
    if (a.objectivos !== undefined)
      addRecord(map, "atleta-objectivos", cipa,
        athleteLabel(a, cipa) + " · objectivos", a.objectivos,
        { parentKey: parent.key, writableKind: "atletas", descriptor: { cipa } });
  });
  Object.entries(store.deletedAtletas || {}).forEach(([cipa, when]) =>
    addRecord(map, "atleta", cipa, "Atleta apagada", null,
      { deletedAt: stamp(when), writableKind: "atletas", descriptor: { cipa } }));

  (store.treinos || []).forEach(t => {
    if (!t?.id) return;
    const shell = { ...t }; delete shell.presencas;
    const parent = addRecord(map, "treino", t.id,
      ["Treino", t.date, t.season, t.escalao, t.teamName].filter(Boolean).join(" · "),
      shell, { writableKind: "treinos", scope: [t.season, t.escalao].join(" · ") });
    (t.presencas || []).forEach(p => {
      const pid = p.cipa ? "cipa:" + p.cipa :
        "num:" + (p.numero ?? "") + ":" + text(p.nome, 80).toLowerCase();
      addRecord(map, "presenca", t.id + "|" + pid,
        "Presenca " + [p.numero, p.nome].filter(Boolean).join(" ") + " · " + t.date,
        p, { parentKey: parent.key, writableKind: "treinos",
          descriptor: { trainingId: t.id, presenceId: pid } });
    });
  });
  Object.entries(store.deletedTreinos || {}).forEach(([id, when]) => {
    if (!(store.treinos || []).some(t => t.id === id))
      addRecord(map, "treino", id, "Treino apagado", null,
        { deletedAt: stamp(when), writableKind: "treinos" });
  });

  const pos = store.posjogo || { games: {}, deletedGames: {}, marginPatterns: {} };
  Object.entries(pos.games || {}).forEach(([gameId, meta]) => {
    const shell = { ...meta };
    ["clips", "deletedClips", "selections", "deletedSelections", "exports",
      "calibrationPoints", "deletedCalibrationPoints", "localAnalysis",
      "nvidiaPoc", "trackingPoc"].forEach(k => delete shell[k]);
    const game = (store.games || []).find(g => g.id === gameId);
    const parent = addRecord(map, "posjogo", gameId,
      "Pos-jogo · " + (game ? gameLabel(game) : gameId), shell,
      { parentKey: "jogo:" + enc(gameId), writableKind: "posjogo",
        descriptor: { gameId } });
    Object.values(meta.clips || {}).forEach(c => addRecord(map, "corte",
      gameId + "|" + c.id, "Corte · " + (c.label || c.id), c,
      { parentKey: parent.key, writableKind: "posjogo", descriptor: { gameId, clipId: c.id } }));
    Object.entries(meta.deletedClips || {}).forEach(([id, when]) => {
      if (!meta.clips?.[id]) addRecord(map, "corte", gameId + "|" + id,
        "Corte apagado", null, { deletedAt: stamp(when), parentKey: parent.key,
          writableKind: "posjogo", descriptor: { gameId, clipId: id } });
    });
    (meta.selections || []).forEach(s => addRecord(map, "seleccao",
      gameId + "|" + s.id, "Seleccao · " + (s.name || s.id), s,
      { parentKey: parent.key, writableKind: "posjogo", descriptor: { gameId, selectionId: s.id } }));
    Object.entries(meta.deletedSelections || {}).forEach(([id, when]) => {
      if (!(meta.selections || []).some(s => s.id === id))
        addRecord(map, "seleccao", gameId + "|" + id, "Seleccao apagada", null,
          { deletedAt: stamp(when), parentKey: parent.key, writableKind: "posjogo",
            descriptor: { gameId, selectionId: id } });
    });
    (meta.exports || []).forEach(x => addRecord(map, "exportacao",
      gameId + "|" + x.id, "Exportacao · " + (x.id || ""), x,
      { parentKey: parent.key, writableKind: "posjogo", descriptor: { gameId, exportId: x.id } }));
    (meta.calibrationPoints || []).forEach(p => addRecord(map, "calibracao",
      gameId + "|" + p.id, "Calibracao · " + (p.label || p.id), p,
      { parentKey: parent.key, writableKind: "posjogo", descriptor: { gameId, pointId: p.id } }));
    Object.entries(meta.deletedCalibrationPoints || {}).forEach(([id, when]) => {
      if (!(meta.calibrationPoints || []).some(p => p.id === id))
        addRecord(map, "calibracao", gameId + "|" + id, "Calibracao apagada", null,
          { deletedAt: stamp(when), parentKey: parent.key, writableKind: "posjogo",
            descriptor: { gameId, pointId: id } });
    });
    [["analise-local", meta.localAnalysis], ["nvidia", meta.nvidiaPoc],
      ["tracking", meta.trackingPoc]].forEach(([kind, value]) => {
      if (value !== undefined) addRecord(map, "posjogo-" + kind, gameId,
        "Pos-jogo arquivado · " + kind, value,
        { parentKey: parent.key, writableKind: "posjogo", descriptor: { gameId, kind } });
    });
  });
  Object.entries(pos.deletedGames || {}).forEach(([id, when]) => {
    if (!pos.games?.[id]) addRecord(map, "posjogo", id, "Pos-jogo apagado", null,
      { deletedAt: stamp(when), parentKey: "jogo:" + enc(id),
        writableKind: "posjogo", descriptor: { gameId: id } });
  });
  Object.entries(pos.marginPatterns?.byCategory || {}).forEach(([cat, value]) =>
    addRecord(map, "padrao-margem", cat, "Padrao de margem · " + cat, value,
      { writableKind: "posjogo", descriptor: { category: cat } }));

  const playbook = store.playbook || { plays: [], deletedPlays: {} };
  (playbook.plays || []).forEach(p => addRecord(map, "jogada", p.id,
    "Jogada · " + [p.name, p.season, p.escalao, p.team].filter(Boolean).join(" · "), p,
    { writableKind: "playbook", scope: [p.season, p.escalao].join(" · ") }));
  Object.entries(playbook.deletedPlays || {}).forEach(([id, when]) => {
    if (!(playbook.plays || []).some(p => p.id === id))
      addRecord(map, "jogada", id, "Jogada apagada", null,
        { deletedAt: stamp(when), writableKind: "playbook" });
  });
  const recovery = store.recuperacao || { records: [], deletedRecords: {} };
  (recovery.records || []).forEach(r => addRecord(map, "recuperacao", r.id,
    "Recuperacao · " + [r.date, r.escalao, r.team, r.numero, r.nome].filter(Boolean).join(" · "), r,
    { writableKind: "recuperacao", scope: [r.date, r.teamEntityId || r.team || "",
      r.cipa ? "cipa:" + r.cipa : "num:" + (r.numero ?? "") + ":" + text(r.nome, 80).toLowerCase()].join("|") }));
  Object.entries(recovery.deletedRecords || {}).forEach(([id, when]) => {
    if (!(recovery.records || []).some(r => r.id === id))
      addRecord(map, "recuperacao", id, "Recuperacao apagada", null,
        { deletedAt: stamp(when), writableKind: "recuperacao" });
  });

  const coach = /** @type {any} */ (store.coachOs || { escaloes: {} });
  addRecord(map, "coachos-global", "global", "Coach OS · cor e seccoes",
    { accent: coach.accent, sections: coach.sections, updatedAt: coach.updatedAt },
    { writableKind: "coachos" });
  Object.entries(coach.escaloes || {}).forEach(([key, row]) => {
    const shell = { ...row }; delete shell.habitChecks;
    const parent = addRecord(map, "coachos", key,
      "Coach OS · " + (row.teamEntityName || key), shell,
      { writableKind: "coachos", descriptor: { escalaoKey: key } });
    Object.entries(row.habitChecks || {}).forEach(([date, habits]) =>
      Object.entries(habits || {}).forEach(([habit, value]) =>
        addRecord(map, "coachos-habito", key + "|" + date + "|" + habit,
          "Habito Coach OS · " + date + " · " + habit, value,
          { parentKey: parent.key, writableKind: "coachos",
            descriptor: { escalaoKey: key, date, habit } })));
  });

  const gestao = store.gestao || { events: [], deletedEvents: {}, deletedRecords: {} };
  (gestao.events || []).forEach(e => {
    const shell = { ...e }; delete shell.participants; delete shell.exceptions;
    const parent = addRecord(map, "gestao-evento", e.id,
      "Gestao · " + [e.date, e.season, e.escalao, e.teamName, e.title].filter(Boolean).join(" · "),
      shell, { writableKind: "gestao-eventos", scope: [e.season, e.escalao].join(" · ") });
    (e.participants || []).forEach(p => {
      const pid = HandballGestao.gestaoAthleteKey(p);
      addRecord(map, "gestao-participante", e.id + "|" + pid,
        "Participante · " + [p.numero, p.nome].filter(Boolean).join(" ") + " · " + e.date,
        p, { parentKey: parent.key, writableKind: "gestao-eventos",
          descriptor: { eventId: e.id, participantId: pid } });
    });
    Object.entries(e.exceptions || {}).forEach(([date, value]) =>
      addRecord(map, "gestao-excepcao", e.id + "|" + date,
        "Excepcao gestao · " + e.title + " · " + date, value,
        { parentKey: parent.key, writableKind: "gestao-eventos",
          descriptor: { eventId: e.id, date } }));
  });
  Object.entries(gestao.deletedEvents || {}).forEach(([id, when]) => {
    if (!(gestao.events || []).some(e => e.id === id))
      addRecord(map, "gestao-evento", id, "Evento de gestao apagado", null,
        { deletedAt: stamp(when), writableKind: "gestao-eventos" });
  });
  const gestaoKind = { myTeams: "gestao-meta", sessions: "gestao-sessoes",
    templates: "gestao-sessoes", availability: "gestao-disponibilidade",
    development: "gestao-desenvolvimento", library: "gestao-biblioteca",
    boards: "gestao-biblioteca", operation: "gestao-operacao",
    communications: "gestao-operacao", audit: "gestao-meta" };
  HandballGestao.GESTAO_COLLECTIONS.forEach(collection => {
    (gestao[collection] || []).forEach(r => {
      if (!r?.id) return;
      addRecord(map, "gestao-" + collection, r.id,
        "Gestao " + collection + " · " + [r.season, r.escalao, r.teamName || r.teamEntityName,
          r.title || r.name || r.label || r.date].filter(Boolean).join(" · "), r,
        { writableKind: gestaoKind[collection] || "gestao",
          descriptor: { collection } });
    });
  });
  Object.entries(gestao.deletedRecords || {}).forEach(([key, when]) => {
    const ix = key.indexOf(":"), collection = ix > 0 ? key.slice(0, ix) : "",
      id = ix > 0 ? key.slice(ix + 1) : key;
    if (collection && !(gestao[collection] || []).some(r => r.id === id))
      addRecord(map, "gestao-" + collection, id, "Registo de gestao apagado", null,
        { deletedAt: stamp(when), writableKind: gestaoKind[collection] || "gestao",
          descriptor: { collection } });
  });
  (gestao.conflicts || []).forEach(c => addRecord(map, "gestao-conflito", c.id,
    "Conflito de gestao · " + (c.title || c.field || c.id), c,
    { writableKind: "gestao-meta" }));
  Object.entries(isObj(gestao.settings) ? gestao.settings : {}).forEach(([k, v]) =>
    addRecord(map, "gestao-setting", k, "Definicao de gestao · " + k, v,
      { writableKind: "gestao-meta", descriptor: { settingKey: k } }));

  const org = /** @type {any} */ (store.organizacao || {});
  HandballOrganization.ORGANIZATION_MANUAL_KEYS.forEach(type => {
    (org.manual?.[type] || []).forEach(r => {
      if (!r?.id) return;
      addRecord(map, "organizacao-" + type, r.id,
        "Base de dados " + type + " · " + (r.name || r.label || r.season || r.id), r,
        { writableKind: "organizacao", descriptor: { type } });
    });
    Object.entries(org.deleted?.[type] || {}).forEach(([id, row]) => {
      if (!(org.manual?.[type] || []).some(r => r.id === id))
        addRecord(map, "organizacao-" + type, id,
          "Base de dados " + type + " apagado", null,
          { deletedAt: stamp(row?.deletedAt), writableKind: "organizacao",
            descriptor: { type, tombstone: clone(row) } });
    });
  });
  (org.audit || []).forEach(r => {
    if (r?.id) addRecord(map, "organizacao-audit", r.id,
      "Auditoria base de dados · " + (r.label || r.action || r.id), r,
      { writableKind: "organizacao" });
  });

  addRecord(map, "minha-equipa", "minhaEquipa", "Minha equipa",
    { value: store.minhaEquipa || "" }, { writableKind: "meta-forbidden" });
  ["fastModeDefault", "focusModeEnabled", "goalZoneEnabled", "goalZoneMode",
    "liveRosterMode", "liveRosterModeExplicit", "playEnabled",
    "plays", "voiceEnabled", "photosSenior", "photosYouth", "dashboardTiles"]
    .forEach(k => addRecord(map, "preferencia", k, "Preferencia · " + k,
      { value: clone(store[k]), prefsUpdatedAt: store.prefsUpdatedAt || null },
      { writableKind: "meta", descriptor: { prefKey: k } }));
  return map;
}
export function recordsChanged(a, b) {
  const keys = new Set([...a.keys(), ...b.keys()]);
  return [...keys].filter(k => (a.get(k)?.hash || "ausente") !==
    (b.get(k)?.hash || "ausente"));
}
export async function contentChecksumForStore(store, fapChecksum) {
  const records = extractRecords(store);
  const payload = { records: [...records.values()]
      .map(r => [r.key, r.hash]).sort((a, b) => a[0].localeCompare(b[0])),
    fapChecksum: fapChecksum || null };
  return HandballFragments.contentChecksum(payload);
}
export async function contentChecksumForFragments(fragments) {
  const payload = (fragments || []).map(f => [f.key, f.kind, f.checksum])
    .sort((a, b) => a[0].localeCompare(b[0]));
  return HandballFragments.contentChecksum(payload);
}

export function fieldDiffs(base, local, remote) {
  const keys = new Set([...Object.keys(isObj(base) ? base : {}),
    ...Object.keys(isObj(local) ? local : {}),
    ...Object.keys(isObj(remote) ? remote : {})]);
  return [...keys].filter(k => !VOLATILE.has(k) &&
    !(same(base?.[k], local?.[k]) && same(base?.[k], remote?.[k])))
    .map(k => ({ field: k, base: clone(base?.[k]), local: clone(local?.[k]),
      remote: clone(remote?.[k]),
      localChanged: !same(base?.[k], local?.[k]),
      remoteChanged: !same(base?.[k], remote?.[k]) }));
}
export function mergedObject(base, local, remote) {
  if (!isObj(local) || !isObj(remote)) return null;
  const baseObj = isObj(base) ? base : {}, out = {}, conflicts = [];
  const keys = new Set([...Object.keys(baseObj), ...Object.keys(local),
    ...Object.keys(remote)]);
  keys.forEach(k => {
    if (VOLATILE.has(k)) {
      const stamps = [baseObj[k], local[k], remote[k]].filter(v => typeof v === "string")
        .sort();
      if (stamps.length) out[k] = stamps[stamps.length - 1];
      else if (local[k] !== undefined) out[k] = clone(local[k]);
      else if (remote[k] !== undefined) out[k] = clone(remote[k]);
      return;
    }
    const lc = !same(baseObj[k], local[k]), rc = !same(baseObj[k], remote[k]);
    if (lc && rc && !same(local[k], remote[k])) conflicts.push(k);
    else if (lc) { if (local[k] !== undefined) out[k] = clone(local[k]); }
    else if (rc) { if (remote[k] !== undefined) out[k] = clone(remote[k]); }
    else if (baseObj[k] !== undefined) out[k] = clone(baseObj[k]);
  });
  if (conflicts.length) return { conflicts };
  if (isObj(local.fieldUpdatedAt) || isObj(remote.fieldUpdatedAt)) {
    out.fieldUpdatedAt = {};
    [...new Set([...Object.keys(local.fieldUpdatedAt || {}),
      ...Object.keys(remote.fieldUpdatedAt || {})])].forEach(k => {
      out.fieldUpdatedAt[k] = [local.fieldUpdatedAt?.[k],
        remote.fieldUpdatedAt?.[k]].filter(Boolean).sort().pop() || "";
    });
  }
  if (local.revision !== undefined || remote.revision !== undefined)
    out.revision = Math.max(Number(local.revision) || 0,
      Number(remote.revision) || 0) + 1;
  return { value: out, conflicts: [] };
}
function containsCipa(value, cipa) {
  if (!value || !cipa) return false;
  if (Array.isArray(value)) {
    if (value.length >= 3 && String(value[2] || "") === String(cipa)) return true;
    return value.some(v => containsCipa(v, cipa));
  }
  if (isObj(value)) {
    if (String(value.cipa || "") === String(cipa)) return true;
    return Object.entries(value).some(([k, v]) => k !== "cipa" && containsCipa(v, cipa));
  }
  return false;
}
export function analyseRecordChanges(input) {
  const o = input || {}, base = o.base || null, local = o.local, remote = o.remote;
  if (o.adoptRemoteExternal) {
    const writable = new Set(o.localWritableKinds || []);
    const keys = new Set([...(base ? base.keys() : []), ...local.keys(), ...remote.keys()]);
    const decisions = [], conflicts = [], localChanged = [], remoteChanged = [];
    keys.forEach(key => {
      const b = base?.get(key) || null, l = local.get(key) || null,
        r = remote.get(key) || null, ref = l || r || b;
      if ((l?.hash || "ausente") === (r?.hash || "ausente")) return;
      const lc = !!base && (l?.hash || "ausente") !== (b?.hash || "ausente");
      const rc = !!base && (r?.hash || "ausente") !== (b?.hash || "ausente");
      if (base && lc && rc && !writable.has(ref.writableKind)) {
        conflicts.push({ id: "conflito-" + key, key, domain: ref.domain,
          label: ref.label, scope: ref.scope, writableKind: ref.writableKind,
          reason: "Mesmo registo editado neste aparelho e na migracao externa desde a base valida.",
          base: b, local: l, remote: r, groupKeys: [key],
          descriptor: ref.descriptor || {},
          fields: fieldDiffs(b?.value, l?.value, r?.value) });
        localChanged.push(key); remoteChanged.push(key); return;
      }
      let chosen, side;
      if (!l || !r) { chosen = l || r; side = l ? "local" : "remote"; }
      else if ((l.value === null) !== (r.value === null)) {
        const liveSide = l.value === null ? "remote" : "local";
        const tombChanged = l.value === null ? lc : rc;
        const liveChanged = l.value === null ? rc : lc;
        side = base && !tombChanged && liveChanged ? liveSide
          : (l.value === null ? "local" : "remote");
        chosen = side === "local" ? l : r;
      } else if (base && lc && !rc) { chosen = l; side = "local"; }
      else if (base && rc && !lc) { chosen = r; side = "remote"; }
      else {
        const localWins = writable.has(ref.writableKind);
        chosen = localWins ? l : r; side = localWins ? "local" : "remote";
      }
      decisions.push({ key, chosen, side, ref });
      (side === "local" ? localChanged : remoteChanged).push(key);
    });
    return { decisions, conflicts, localChanged, remoteChanged,
      localDirty: localChanged.length > 0,
      remoteDirty: remoteChanged.length > 0, adoptedExternal: true };
  }
  const keys = new Set([...(base ? base.keys() : []), ...local.keys(), ...remote.keys()]);
  const decisions = [], conflicts = [], suppressed = new Set();
  const changed = (side, rec, baseRec) => {
    if (base) return (rec?.hash || "ausente") !== (baseRec?.hash || "ausente");
    const other = side === "local" ? remote.get(rec?.key) : local.get(rec?.key);
    if ((rec?.hash || "ausente") === (other?.hash || "ausente")) return false;
    const frag = side === "local" ? o.localFragmentChanged : o.remoteFragmentChanged;
    return typeof frag === "function" ? !!frag(rec || other) : true;
  };
  const info = new Map();
  keys.forEach(key => {
    const b = base?.get(key) || null, l = local.get(key) || null,
      r = remote.get(key) || null, ref = l || r || b;
    info.set(key, { key, base: b, local: l, remote: r, ref,
      localChanged: changed("local", l, b), remoteChanged: changed("remote", r, b) });
  });
  const localChanged = [...info.values()].filter(x => x.localChanged).map(x => x.key);
  const remoteChanged = [...info.values()].filter(x => x.remoteChanged).map(x => x.key);

  const groupConflict = (parent, groupKeys, reason) => {
    const unique = [...new Set(groupKeys)].filter(k => info.has(k));
    unique.forEach(k => suppressed.add(k));
    const l = parent.local, r = parent.remote;
    conflicts.push({ id: "conflito-" + parent.key, key: parent.key,
      domain: parent.ref.domain, label: parent.ref.label, scope: parent.ref.scope,
      writableKind: parent.ref.writableKind, reason,
      base: parent.base, local: l, remote: r, groupKeys: unique,
      descriptor: parent.ref.descriptor || {},
      fields: fieldDiffs(parent.base?.value, l?.value, r?.value) });
  };
  info.forEach(item => {
    if (suppressed.has(item.key)) return;
    const parentDomains = ["jogo", "atleta", "treino", "gestao-evento", "posjogo"];
    if (!parentDomains.includes(item.ref.domain)) return;
    const localDeleted = !item.local || item.local.value === null;
    const remoteDeleted = !item.remote || item.remote.value === null;
    if (localDeleted === remoteDeleted) return;
    const deleteSide = localDeleted ? "local" : "remote";
    const editSide = localDeleted ? "remote" : "local";
    const deleteChanged = deleteSide === "local" ? item.localChanged : item.remoteChanged;
    const editChanged = editSide === "local" ? item.localChanged : item.remoteChanged;
    if (!deleteChanged && base) return;
    const children = [...info.values()].filter(child =>
      child.key !== item.key && (child.ref.parentKey === item.key ||
        (item.ref.domain === "jogo" && child.ref.parentKey === "posjogo:" + enc(item.ref.id)) ||
        (item.ref.domain === "atleta" &&
          (containsCipa((editSide === "local" ? child.local : child.remote)?.value, item.ref.id) ||
           (() => { const v=(editSide === "local" ? child.local : child.remote)?.value;
             const a=(editSide === "local" ? item.local : item.remote)?.value ||
               item.base?.value || {};
             const name=a.nomeCurto || a.nome || "";
             return !!name && isObj(v) && (v.jogadora===name || v.nome===name); })()) &&
          (editSide === "local" ? child.localChanged : child.remoteChanged))));
    const childEditChanged = children.some(child =>
      editSide === "local" ? child.localChanged : child.remoteChanged);
    const childDeleteChanged = children.some(child =>
      deleteSide === "local" ? child.localChanged : child.remoteChanged);
    if (editChanged || childEditChanged)
      groupConflict(item, [item.key, ...children.map(c => c.key)],
        "Um aparelho apagou e o outro editou este registo ou dependentes.");
  });
  const recoveryByScope = new Map();
  info.forEach(item => {
    if (item.ref.domain !== "recuperacao" || !item.ref.scope || suppressed.has(item.key)) return;
    if (!recoveryByScope.has(item.ref.scope)) recoveryByScope.set(item.ref.scope, []);
    recoveryByScope.get(item.ref.scope).push(item);
  });
  recoveryByScope.forEach(items => {
    const localItems = items.filter(x => x.local?.value && x.localChanged);
    const remoteItems = items.filter(x => x.remote?.value && x.remoteChanged);
    const pair = localItems.find(l => remoteItems.some(r => r.key !== l.key &&
      r.remote.hash !== l.local.hash));
    if (!pair) return;
    const other = remoteItems.find(r => r.key !== pair.key);
    const groupKeys = items.map(x => x.key);
    groupKeys.forEach(k => suppressed.add(k));
    conflicts.push({ id: "conflito-recuperacao-ambito-" + enc(pair.ref.scope),
      key: pair.key, domain: "recuperacao", label: pair.ref.label,
      scope: pair.ref.scope, writableKind: "recuperacao",
      reason: "Mesmo dia/equipa/atleta criado ou editado nos dois aparelhos com registos diferentes.",
      base: pair.base, local: pair.local, remote: other.remote,
      descriptor: pair.ref.descriptor || {},
      groupKeys, synthetic: "recuperacao-ambito",
      fields: fieldDiffs(pair.base?.value, pair.local?.value, other.remote?.value) });
  });

  info.forEach(item => {
    if (suppressed.has(item.key)) return;
    const { base: b, local: l, remote: r, ref } = item;
    const lh = l?.hash || "ausente", rh = r?.hash || "ausente";
    if (lh === rh) {
      if (item.localChanged || item.remoteChanged)
        decisions.push({ key: item.key, chosen: l || r, side: "ambos", ref });
      return;
    }
    if (base && !item.localChanged && item.remoteChanged) {
      decisions.push({ key: item.key, chosen: r, side: "remote", ref }); return;
    }
    if (base && item.localChanged && !item.remoteChanged) {
      decisions.push({ key: item.key, chosen: l, side: "local", ref }); return;
    }
    if (!base && item.localChanged && !item.remoteChanged) {
      decisions.push({ key: item.key, chosen: l, side: "local", ref }); return;
    }
    if (!base && !item.localChanged && item.remoteChanged) {
      decisions.push({ key: item.key, chosen: r, side: "remote", ref }); return;
    }
    if (!base && !item.localChanged && !item.remoteChanged) {
      decisions.push({ key: item.key, chosen: r || l, side: r ? "remote" : "local", ref }); return;
    }
    if (!base && (!l || !r)) {
      const present = l || r, absent = l ? r : l;
      if (!absent || absent.value !== null) {
        decisions.push({ key: item.key, chosen: present,
          side: l ? "local" : "remote", ref }); return;
      }
    }
    if ((!l || l.value === null) !== (!r || r.value === null)) {
      conflicts.push({ id: "conflito-" + item.key, key: item.key,
        domain: ref.domain, label: ref.label, scope: ref.scope,
        writableKind: ref.writableKind,
        reason: "Um aparelho apagou e o outro editou/criou o mesmo registo.",
        base: b, local: l, remote: r, groupKeys: [item.key],
        descriptor: ref.descriptor || {},
        fields: fieldDiffs(b?.value, l?.value, r?.value) });
      return;
    }
    const merged = mergedObject(b?.value, l?.value, r?.value);
    if (merged?.value) {
      decisions.push({ key: item.key,
        chosen: { ...ref, value: merged.value, deletedAt: null,
          hash: canonical(stripped(merged.value)) },
        side: "fundido", ref });
      return;
    }
    conflicts.push({ id: "conflito-" + item.key, key: item.key,
      domain: ref.domain, label: ref.label, scope: ref.scope,
      writableKind: ref.writableKind,
      reason: "Mesmo registo editado nos dois aparelhos" +
        (merged?.conflicts?.length ? " nos campos " + merged.conflicts.join(", ") : "") + ".",
      base: b, local: l, remote: r, groupKeys: [item.key],
      descriptor: ref.descriptor || {},
      fields: fieldDiffs(b?.value, l?.value, r?.value),
      conflictingFields: merged?.conflicts || [] });
  });
  return { decisions, conflicts, localChanged, remoteChanged,
    localDirty: localChanged.length > 0, remoteDirty: remoteChanged.length > 0 };
}

export function valueText(value) {
  if (value === undefined) return "—";
  if (value === null) return "apagado/vazio";
  if (Array.isArray(value)) return value.length + " item(ns)";
  if (isObj(value)) {
    const keys = Object.keys(value).filter(k => k !== "cipa");
    return keys.slice(0, 5).map(k => k + ": " + valueText(value[k])).join("; ") ||
      "objecto vazio";
  }
  return text(value, 120);
}
export function conflictGroupKey(conflict) {
  const gameId = conflict?.descriptor?.gameId;
  if (gameId && ["evento", "stint", "posjogo", "corte", "seleccao",
    "exportacao", "calibracao"].includes(conflict.domain) ||
    (gameId && String(conflict.domain || "").startsWith("posjogo-")))
    return "jogo:" + gameId;
  if (conflict?.domain === "jogo") return "jogo:" + (conflict.descriptor?.gameId || conflict.key);
  return "registo:" + conflict.key;
}
export function groupConflicts(conflicts) {
  const groups = new Map();
  (conflicts || []).forEach(conflict => {
    const key = conflictGroupKey(conflict);
    if (!groups.has(key)) {
      const label = key.startsWith("jogo:")
        ? String(conflict.label || "Jogo").split(" · evento")[0]
            .split(" · sete em campo")[0].replace(/^Pos-jogo · /, "")
        : conflict.label;
      groups.set(key, { key, label, scope: conflict.scope || "",
        conflicts: [], domains: {} });
    }
    const group = groups.get(key);
    group.conflicts.push(conflict);
    group.domains[conflict.domain] = (group.domains[conflict.domain] || 0) + 1;
  });
  return [...groups.values()];
}
export function conflictSummaryText(conflicts, maxGroups = 6) {
  const list = conflicts || [];
  if (!list.length) return "sem conflitos";
  const groups = groupConflicts(list);
  const shown = groups.slice(0, maxGroups).map(group => {
    const parts = Object.entries(group.domains)
      .map(([domain, count]) => count + " " + domain).join(", ");
    return group.label + " (" + parts + ")";
  });
  return list.length + " registo(s) em " + groups.length + " grupo(s): " +
    shown.join("; ") +
    (groups.length > maxGroups ? "; +" + (groups.length - maxGroups) + " grupo(s)" : "");
}
export function conflictSummary(conflict) {
  return { id: conflict.id, label: conflict.label, scope: conflict.scope || "",
    reason: conflict.reason,
    fields: (conflict.fields || []).filter(f => f.field !== "cipa").map(f => ({
      field: f.field, base: valueText(f.base), local: valueText(f.local),
      remote: valueText(f.remote) })) };
}
export const HandballSmartSync = Object.freeze({
  ANCESTRY_VERSION, SYNC_RELATIONS, sanitizeCounts, sanitizeAncestry,
  legacyAncestry, ancestryFromRemote, isAncestorId, externalLegacyParent,
  isLegacyDescendantOfKnown,
  classifyAncestry,
  makeAncestry, ancestryText, syncableStore, extractRecords, recordsChanged,
  contentChecksumForStore, contentChecksumForFragments, analyseRecordChanges,
  conflictGroupKey, groupConflicts, conflictSummaryText,
  conflictSummary, valueText, fieldDiffs, mergedObject
});
