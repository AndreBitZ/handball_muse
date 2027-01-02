import { normalizeEscalao, escalaoBase, escalaoComGenero, normalizeGenero,
  generoLabel } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
const cloneManual = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const slugManual = v => HandballIdentity.normalizeIdentityText(v).replace(/\s+/g, "-") || "por-definir";
export const ORGANIZATION_MANUAL_KEYS = Object.freeze(["countries", "seasons",
  "clubs", "teams", "competitions", "phases", "escaloes", "memberships",
  "participations"]);
export function emptyManualOrganization() {
  return Object.fromEntries(ORGANIZATION_MANUAL_KEYS.map(k => [k, []]));
}
const manualOf = org => {
  const src = org?.manual && typeof org.manual === "object" ? org.manual : {};
  return Object.fromEntries(ORGANIZATION_MANUAL_KEYS.map(k =>
    [k, Array.isArray(src[k]) ? cloneManual(src[k]) : []]));
};
const deletedOf = org => org?.deleted && typeof org.deleted === "object" &&
  !Array.isArray(org.deleted) ? cloneManual(org.deleted) : {};
const auditOf = org => Array.isArray(org?.audit) ? cloneManual(org.audit) : [];
export function organizationIdentityKeys(type, row = {}) {
  const keys = new Set();
  const add = v => { const x = slugManual(v); if (x && x !== "por-definir") keys.add(x); };
  if (row.id) keys.add("id:" + row.id);
  if (type === "countries") { add("code:" + (row.code || "")); add("name:" + (row.name || "")); }
  else if (type === "seasons") {
    if (row.season || row.label)
      add([row.countryId || "pais:pt", row.season || row.label].join("|"));
  } else if (type === "clubs") {
    const country = row.countryId || "pais:pt";
    add(country + "|key:" + (row.key || HandballIdentity.teamIdentityKey(row.name)));
    add(country + "|name:" + (row.name || ""));
  } else if (type === "teams") {
    const esc = normalizeEscalao(row.escalao), variant = row.variant || "";
    if (row.clubId) add([row.clubId, esc, variant].join("|"));
    add([row.countryId || "pais:pt",
      row.clubKey || HandballIdentity.teamIdentityKey(row.clubName || row.name),
      esc, variant].join("|"));
  } else if (type === "competitions") {
    const scope = [row.countryId || "pais:pt", row.season || "",
      normalizeEscalao(row.escalao)].join("|");
    if (row.code) add(scope + "|code:" + row.code);
    if (row.name) add(scope + "|name:" + row.name);
  } else if (type === "phases") {
    add((row.competitionId || "") + "|" +
      (row.label || [row.name, row.zone].filter(Boolean).join(" · ")));
  } else if (type === "escaloes") {
    add(row.label || escalaoComGenero(row.escalaoBase || row.base, row.genero));
  } else if (type === "athletes") { add(row.cipa || row.id); }
  else if (type === "memberships") {
    if (row.cipa && row.teamEntityId)
      keys.add(["membership", row.cipa, row.teamEntityId, row.season || ""].join("|"));
  }
  (row.aliases || []).forEach(alias => {
    if (type === "countries") add("name:" + alias);
    else if (type === "clubs") add((row.countryId || "pais:pt") + "|name:" + alias);
    else if (type === "competitions") add([row.countryId || "pais:pt",
      row.season || "", normalizeEscalao(row.escalao), "name:" + alias].join("|"));
    else if (type === "phases") add((row.competitionId || "") + "|" + alias);
  });
  (row.identityKeys || []).forEach(k => keys.add(String(k)));
  return [...keys];
}
export function organizationTombstone(deleted, type, row, manualRow) {
  const rows = deleted?.[type] && typeof deleted[type] === "object" ? deleted[type] : {};
  const keys = new Set(organizationIdentityKeys(type, row));
  const hit = Object.values(rows).find(t => t && (
    t.id === row?.id || (t.keys || []).some(k => keys.has(String(k)))));
  if (!hit) return null;
  if (manualRow?.updatedAt && hit.deletedAt && manualRow.updatedAt > hit.deletedAt)
    return null;
  return hit;
}

// Tombstone equipa/clube -> alvo fundido vivo, ou null se apagada sem alvo.
export function organizationTombstoneTarget(deleted, rows, cand, manual, attach) {
  const find = (type, id) => (manual?.[type] || [])
    .find(row => String(row.id) === String(id));
  const tomb = organizationTombstone(deleted, "teams",
    { id: cand.teamEntityId, ...cand }, find("teams", cand.teamEntityId)) ||
    organizationTombstone(deleted, "clubs",
      { id: cand.clubId, name: cand.clubName, countryId: cand.countryId },
      find("clubs", cand.clubId));
  if (!tomb) return undefined;
  const target = tomb.mergedInto && rows.find(row =>
    row.teamEntityId === tomb.mergedInto || row.clubId === tomb.mergedInto);
  if (target && attach) attach(target);
  return target || null;
}

export function applyManualOrganization({ collections, fapTeams, prev, store, counts }) {
  const manual = manualOf(prev), deleted = deletedOf(prev), audit = auditOf(prev);
  const mergeManual = (type, rows) => {
    (manual[type] || []).forEach(m => {
      if (!m?.id) return;
      const keys = new Set(organizationIdentityKeys(type, m));
      let ix = rows.findIndex(r => r.id === m.id ||
        organizationIdentityKeys(type, r).some(k => keys.has(k)));
      if (ix < 0) { rows.push(cloneManual(m)); return; }
      const derived = rows[ix];
      rows[ix] = { ...derived, ...cloneManual(m), id: m.id,
        aliases: [...new Set([...(derived.aliases || []), ...(m.aliases || [])])],
        sources: [...new Set([...(derived.sources || []), "manual"])] };
      if (derived.id !== m.id) {
        const remap = (list, fields) => list.forEach(r => fields.forEach(f => {
          if (r[f] === derived.id) r[f] = m.id; }));
        remap(collections.teams, ["clubId"]); remap(collections.memberships, ["clubId", "teamEntityId"]);
        remap(collections.participations, ["countryId", "seasonId", "clubId", "teamEntityId", "competitionId", "phaseId"]);
        remap(collections.phases, ["competitionId", "countryId"]);
        remap(collections.competitions, ["countryId", "seasonId"]);
        remap(collections.seasons, ["countryId"]);
        [...fapTeams.values()].forEach(r => {
          ["clubId", "teamEntityId", "competitionId", "phaseId", "countryId"].forEach(f => {
            if (r[f] === derived.id) r[f] = m.id; }); });
      }
    });
  };
  ["countries", "seasons", "clubs", "teams", "competitions", "phases",
    "memberships", "participations"].forEach(type => mergeManual(type, collections[type]));
  const remapAll = (oldId, newId) => {
    if (!oldId || oldId === newId) return;
    const remap = (list, fields) => list.forEach(r => fields.forEach(f => {
      if (r[f] === oldId) r[f] = newId; }));
    remap(collections.teams, ["clubId", "countryId"]);
    remap(collections.memberships, ["clubId", "teamEntityId"]);
    remap(collections.participations, ["countryId", "seasonId", "clubId", "teamEntityId", "competitionId", "phaseId"]);
    remap(collections.phases, ["competitionId", "countryId"]);
    remap(collections.competitions, ["countryId", "seasonId"]);
    remap(collections.seasons, ["countryId"]);
    remap(collections.clubs, ["countryId"]);
    [...fapTeams.values()].forEach(r => {
      ["clubId", "teamEntityId", "competitionId", "phaseId", "countryId"].forEach(f => {
        if (r[f] === oldId) r[f] = newId; }); });
  };
  const dedupe = (type, keyFn) => {
    const seen = new Map(), out = [];
    collections[type].forEach(row => {
      const keys = keyFn(row).filter(Boolean);
      const hit = keys.map(k => seen.get(k)).find(Boolean);
      if (!hit) { out.push(row); keys.forEach(k => seen.set(k, row)); return; }
      hit.aliases = [...new Set([...(hit.aliases || []), ...(row.aliases || []),
        row.name, row.label].filter(Boolean))];
      hit.seasons = [...new Set([...(hit.seasons || []), ...(row.seasons || [])])];
      remapAll(row.id, hit.id);
    });
    collections[type] = out;
  };
  dedupe("countries", r => organizationIdentityKeys("countries", r).filter(k => !k.startsWith("id:")));
  dedupe("seasons", r => [r.countryId + "|" + r.season]);
  dedupe("clubs", r => organizationIdentityKeys("clubs", r).filter(k => !k.startsWith("id:")));
  dedupe("teams", r => [r.clubId + "|" + normalizeEscalao(r.escalao) + "|" + (r.variant || "")]);
  dedupe("competitions", r => organizationIdentityKeys("competitions", r).filter(k => !k.startsWith("id:")));
  dedupe("phases", r => [r.competitionId + "|" + slugManual(r.label || "por-definir")]);
  dedupe("memberships", r => [r.cipa + "|" + r.teamEntityId + "|" + (r.season || "")]);
  dedupe("participations", r => [r.teamEntityId + "|" + r.phaseId]);
  const manualById = type => new Map((manual[type] || []).map(r => [r.id, r]));
  const applyTombstones = type => {
    const rows = collections[type], byId = manualById(type);
    collections[type] = rows.filter(row => {
      const tomb = organizationTombstone(deleted, type, row, byId.get(row.id));
      if (!tomb) return true;
      if (tomb.mergedInto && tomb.mergedInto !== row.id) {
        const target = rows.find(r => r.id === tomb.mergedInto) ||
          (manual[type] || []).find(r => r.id === tomb.mergedInto);
        if (target) {
          const remap = (list, fields) => list.forEach(r => fields.forEach(f => {
            if (r[f] === row.id) r[f] = target.id; }));
          remap(collections.teams, ["clubId", "countryId"]);
          remap(collections.memberships, ["clubId", "teamEntityId"]);
          remap(collections.participations, ["countryId", "seasonId", "clubId", "teamEntityId", "competitionId", "phaseId"]);
          remap(collections.phases, ["competitionId", "countryId"]);
          remap(collections.competitions, ["countryId", "seasonId"]);
          remap(collections.seasons, ["countryId"]);
          remap(collections.clubs, ["countryId"]);
          [...fapTeams.values()].forEach(r => {
            ["clubId", "teamEntityId", "competitionId", "phaseId", "countryId"].forEach(f => {
              if (r[f] === row.id) r[f] = target.id; }); });
        }
      }
      return false;
    });
  };
  ["countries", "seasons", "clubs", "teams", "competitions", "phases",
    "memberships"].forEach(applyTombstones);
  const countryIds = new Set(collections.countries.map(r => r.id));
  const seasonValues = new Set(collections.seasons.map(r => r.season));
  const clubIds = new Set(collections.clubs.map(r => r.id));
  const teamIds = new Set(collections.teams.map(r => r.id));
  const competitionIds = new Set(collections.competitions.map(r => r.id));
  const phaseIds = new Set(collections.phases.map(r => r.id));
  const escalaoRows = [];
  const ensureEscalao = (escalao, genero) => {
    const label = escalaoComGenero(escalao, genero || normalizeGenero("", escalao));
    if (!label || label === "Escalão desconhecido") return;
    const id = "escalao:" + slugManual(label);
    if (!escalaoRows.some(r => r.id === id)) escalaoRows.push({ id, label,
      escalaoBase: escalaoBase(label), genero: normalizeGenero(genero, label),
      generoLabel: generoLabel(genero, label), sources: ["derivado"] });
  };
  collections.teams.forEach(t => ensureEscalao(t.escalao, t.genero));
  collections.competitions.forEach(c => ensureEscalao(c.escalao, c.genero));
  (manual.escaloes || []).forEach(m => {
    const ix = escalaoRows.findIndex(r => r.id === m.id ||
      organizationIdentityKeys("escaloes", r).some(k =>
        organizationIdentityKeys("escaloes", m).includes(k)));
    if (ix >= 0) escalaoRows[ix] = { ...escalaoRows[ix], ...cloneManual(m) };
    else escalaoRows.push(cloneManual(m));
  });
  const deadEscaloes = escalaoRows.filter(r =>
    organizationTombstone(deleted, "escaloes", r, (manual.escaloes || []).find(m => m.id === r.id)));
  const deadEscalaoLabels = new Set(deadEscaloes.map(r => normalizeEscalao(r.label)));
  const escaloes = escalaoRows.filter(r => !deadEscaloes.includes(r))
    .sort((a, b) => a.label.localeCompare(b.label, "pt"));
  collections.teams = collections.teams.filter(t =>
    clubIds.has(t.clubId) && (!t.countryId || countryIds.has(t.countryId)) &&
    !deadEscalaoLabels.has(normalizeEscalao(t.escalao)));
  const liveTeamIds = new Set(collections.teams.map(r => r.id));
  collections.competitions = collections.competitions.filter(c =>
    countryIds.has(c.countryId) && (!c.season || seasonValues.has(c.season) ||
      !(deleted.seasons && Object.keys(deleted.seasons).length)) &&
    !deadEscalaoLabels.has(normalizeEscalao(c.escalao)));
  const liveCompetitionIds = new Set(collections.competitions.map(r => r.id));
  collections.phases = collections.phases.filter(ph => liveCompetitionIds.has(ph.competitionId));
  const livePhaseIds = new Set(collections.phases.map(r => r.id));
  collections.memberships = collections.memberships.filter(m =>
    liveTeamIds.has(m.teamEntityId) && !(store?.deletedAtletas || {})[m.cipa]);
  collections.participations = collections.participations.filter(r =>
    liveTeamIds.has(r.teamEntityId) && livePhaseIds.has(r.phaseId));
  const dedupeFinal = (type, keyFn) => {
    const seen = new Set();
    collections[type] = collections[type].filter(row => {
      const key = keyFn(row);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  };
  dedupeFinal("memberships", r => [r.cipa, r.teamEntityId, r.season || ""].join("|"));
  dedupeFinal("participations", r => [r.teamEntityId, r.phaseId].join("|"));
  collections.memberships.forEach(m => {
    const team = collections.teams.find(t => t.id === m.teamEntityId);
    if (team) { m.clubId = team.clubId; m.clubName = team.clubName;
      m.teamEntityName = team.name; }
  });
  collections.participations.forEach(r => {
    const team = collections.teams.find(t => t.id === r.teamEntityId);
    if (team) { r.clubId = team.clubId; r.clubName = team.clubName;
      r.teamEntityName = team.name; }
  });
  collections.clubs.forEach(c => { c.teamIds = collections.teams
    .filter(t => t.clubId === c.id).map(t => t.id); });
  collections.teams.forEach(t => {
    t.seasons = [...new Set(t.seasons || [])].filter(v => seasonValues.has(v) ||
      !(deleted.seasons && Object.keys(deleted.seasons).length));
    t.competitionIds = [...new Set(collections.participations
      .filter(r => r.teamEntityId === t.id).map(r => r.competitionId))];
    t.phaseIds = [...new Set(collections.participations
      .filter(r => r.teamEntityId === t.id).map(r => r.phaseId))];
    t.participationIds = collections.participations
      .filter(r => r.teamEntityId === t.id).map(r => r.id);
    t.competitions = [...new Set(collections.participations
      .filter(r => r.teamEntityId === t.id).map(r => r.competitionName))];
  });
  collections.competitions.forEach(c => { c.phaseIds = collections.phases
    .filter(ph => ph.competitionId === c.id).map(ph => ph.id); });
  const fapRows = [...fapTeams.values()].filter(r => liveTeamIds.has(r.teamEntityId) &&
    (!r.phaseId || livePhaseIds.has(r.phaseId)))
    .sort((a, b) => a.teamEntityName.localeCompare(b.teamEntityName, "pt"));
  const finalCounts = { ...counts, countries: collections.countries.length,
    seasons: collections.seasons.length, clubs: collections.clubs.length,
    teams: collections.teams.length, memberships: collections.memberships.length,
    competitions: collections.competitions.length, phases: collections.phases.length,
    participations: collections.participations.length, escaloes: escaloes.length };
  return { collections, escaloes, manual, deleted, audit, fapRows, finalCounts };
}
export { manualOf, deletedOf, auditOf };
