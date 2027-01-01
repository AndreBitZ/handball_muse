import { normalizeEscalao, officialKeyForEscalao, normalizeGenero, escalaoBase,
  escalaoComGenero, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.182.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.182.0";
import { ORGANIZATION_MANUAL_KEYS, emptyManualOrganization,
  organizationIdentityKeys, organizationTombstone,
  organizationTombstoneTarget, applyManualOrganization,
  manualOf, deletedOf, auditOf } from "./38b-organizacao-manual.mjs?v=v8.182.0";
import { DEFAULT_COUNTRY, countryFor, TACA_ELIMINATORIAS,
  normalizeCupRound, competitionKindFor, stageFieldLabel,
  stageUnknownLabel, compareStageLabels, parseCompetition,
  splitTeamName, teamEntityFor, calendarFixtureKey,
  calendarFixtureRows, stageLabelFor, competitionLabel }
  from "./38a-etapas-competicao.mjs?v=v8.182.0";
export { DEFAULT_COUNTRY, countryFor, TACA_ELIMINATORIAS,
  normalizeCupRound, competitionKindFor, stageFieldLabel,
  stageUnknownLabel, compareStageLabels, parseCompetition,
  teamEntityFor, calendarFixtureKey, calendarFixtureRows,
  stageLabelFor, competitionLabel };
export { ORGANIZATION_MANUAL_KEYS, emptyManualOrganization,
  organizationIdentityKeys, organizationTombstone,
  organizationTombstoneTarget };

export const ORGANIZATION_VERSION = 4;
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const clean = v => String(v || "").replace(/\s+/g, " ").trim();
const slug = v => HandballIdentity.normalizeIdentityText(v).replace(/\s+/g, "-") || "por-definir";
const seasonClean = v => {
  const raw = clean(v).replace("/", "-");
  const m = raw.match(/(20\d{2})\s*-\s*(\d{2}|20\d{2})/);
  return m ? m[1] + "-" + String(m[2]).slice(-2) : raw;
};
const dateOnly = v => {
  const t = clean(v);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
};
const addDays = (dateIso, n) => {
  const d = new Date(dateIso + "T12:00:00"); d.setDate(d.getDate() + n);
  const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};

export function emptyOrganization() {
  return { version: ORGANIZATION_VERSION, countries: [], seasons: [], clubs: [],
    teams: [], memberships: [], competitions: [], phases: [], participations: [],
    escaloes: [], manual: emptyManualOrganization(), deleted: {}, audit: [],
    fapTeams: [], counts: { countries: 0, seasons: 0, clubs: 0, teams: 0,
      memberships: 0, competitions: 0, phases: 0, participations: 0, athletes: 0,
      games: 0, events: 0, trainings: 0, migrationPreserved: true }, migratedAt: null };
}

function seasonFromDate(date) {
  const m = clean(date).match(/^(20\d{2})-(\d{2})/);
  if (!m) return "";
  const year = Number(m[1]), month = Number(m[2]);
  const start = month >= 8 ? year : year - 1;
  return start + "-" + String(start + 1).slice(2);
}

function sourceCounts(store) {
  const games = Array.isArray(store?.games) ? store.games : [];
  return { games: games.length,
    events: games.reduce((n, g) => n + ((g?.events || []).length), 0),
    athletes: Object.keys(store?.atletas || {}).length,
    trainings: Array.isArray(store?.treinos) ? store.treinos.length : 0 };
}

// Linhas manuais antigas seguem o mesmo modelo: competição PO23/Taça
// com ID antigo funde na identidade canónica, fase genérica com
// eliminatória conhecida migra, e genérica sem rótulo não duplica a
// específica já derivada dos jogos/FAP. Não muta o prev recebido.
function normalizeManualStageRows(prev, collections) {
  if (!prev || typeof prev !== "object" || !prev.manual) return prev;
  const manual = {};
  ORGANIZATION_MANUAL_KEYS.forEach(k => {
    manual[k] = Array.isArray(prev.manual[k]) ? clone(prev.manual[k]) : [];
  });
  const compIdMap = new Map(), phaseIdMap = new Map();
  manual.competitions.forEach(c => {
    const parsed = parseCompetition(c.name, { season: c.season,
      escalao: c.escalao, countryId: c.countryId,
      countryName: c.countryName, competitionCode: c.code });
    c.kind = parsed.kind; c.competitionKind = parsed.kind;
    c.stageKind = parsed.stageKind;
    if (parsed.kind === "taca" && c.id !== parsed.competitionId &&
        /:(po23|taca-portugal):/.test(String(c.id || ""))) {
      compIdMap.set(c.id, parsed.competitionId);
      c.id = parsed.competitionId;
      if (!c.code) c.code = parsed.code;
      c.name = parsed.name;
    }
  });
  const remapComp = row => {
    if (row && compIdMap.has(row.competitionId))
      row.competitionId = compIdMap.get(row.competitionId);
  };
  manual.phases.forEach(ph => {
    remapComp(ph);
    const comp = collections.competitions.find(c => c.id === ph.competitionId) ||
      manual.competitions.find(c => c.id === ph.competitionId);
    const parsed = parseCompetition(comp?.name || "", {
      season: ph.season || comp?.season, escalao: ph.escalao || comp?.escalao,
      countryId: ph.countryId || comp?.countryId,
      countryName: ph.countryName || comp?.countryName,
      competitionCode: comp?.code, competitionEntityId: ph.competitionId,
      phaseEntityId: ph.id, phaseName: ph.name, zone: ph.zone,
      phaseLabel: ph.label, eliminatoria: ph.eliminatoria });
    ph.kind = parsed.kind; ph.competitionKind = parsed.kind;
    ph.stageKind = parsed.stageKind;
    ph.eliminatoria = parsed.eliminatoria;
    ph.eliminatoriaKey = parsed.eliminatoriaKey;
    ph.eliminatoriaOrder = parsed.eliminatoriaOrder;
    if (parsed.phaseLabel) {
      ph.name = parsed.phaseName; ph.zone = parsed.zone;
      ph.label = parsed.phaseLabel;
      if (ph.id !== parsed.phaseId &&
          /(eliminatorias|por-definir|fase-zona)/.test(String(ph.id || ""))) {
        phaseIdMap.set(ph.id, parsed.phaseId);
        ph.id = parsed.phaseId;
      }
    } else if (parsed.kind === "taca") {
      ph.name = ""; ph.zone = ""; ph.label = "";
    }
  });
  manual.participations.forEach(row => {
    remapComp(row);
    if (phaseIdMap.has(row.phaseId)) row.phaseId = phaseIdMap.get(row.phaseId);
    const parsed = parseCompetition(row.competitionName || "", {
      season: row.season, escalao: row.escalao,
      countryId: row.countryId, countryName: row.countryName,
      competitionCode: row.competitionCode,
      competitionEntityId: row.competitionId, phaseEntityId: row.phaseId,
      phaseName: row.phaseName, zone: row.zone,
      phaseLabel: row.phaseLabel, eliminatoria: row.eliminatoria });
    row.kind = parsed.kind; row.competitionKind = parsed.kind;
    row.stageKind = parsed.stageKind;
    row.eliminatoria = parsed.eliminatoria;
    row.eliminatoriaOrder = parsed.eliminatoriaOrder;
    if (parsed.phaseLabel) {
      row.phaseName = parsed.phaseName; row.zone = parsed.zone;
      row.phaseLabel = parsed.phaseLabel;
      if (/(eliminatorias|por-definir|fase-zona)/.test(String(row.phaseId || "")))
        row.phaseId = parsed.phaseId;
    } else if (parsed.kind === "taca") {
      row.phaseName = ""; row.zone = ""; row.phaseLabel = "";
    }
  });
  // Genérica manual não ressuscita ao lado da específica derivada.
  const specificPhases = collections.phases.filter(ph => ph.label);
  manual.phases = manual.phases.filter(ph => ph.label ||
    !specificPhases.some(x => x.competitionId === ph.competitionId));
  const specificParts = collections.participations.filter(r => r.phaseLabel);
  manual.participations = manual.participations.filter(row => row.phaseLabel ||
    !specificParts.some(x => x.teamEntityId === row.teamEntityId &&
      x.competitionId === row.competitionId));
  return { ...prev, manual };
}

export function deriveOrganization(store, previous) {
  const prev = previous && typeof previous === "object" ? previous : store?.organizacao;
  const countries = new Map(), seasons = new Map(), clubs = new Map(), teams = new Map(),
    memberships = new Map(), competitions = new Map(), phases = new Map(),
    participations = new Map(), fapTeams = new Map();
  const ensureCountrySeason = meta => {
    const country = countryFor(meta);
    if (!countries.has(country.id)) countries.set(country.id,
      { ...country, aliases: [], sources: [] });
    const row = countries.get(country.id);
    if (meta.source && !row.sources.includes(meta.source)) row.sources.push(meta.source);
    const season = seasonClean(meta.season || meta.epoca);
    let seasonRow = null;
    if (season) {
      const id = "epoca:" + slug(country.code || country.name) + ":" + season;
      if (!seasons.has(id)) seasons.set(id, { id, countryId: country.id,
        countryName: country.name, season, label: season, sources: [] });
      seasonRow = seasons.get(id);
      if (meta.source && !seasonRow.sources.includes(meta.source)) seasonRow.sources.push(meta.source);
    }
    return { country: row, season, seasonRow };
  };
  const prevClubByKey = new Map((prev?.clubs || []).map(c => [c.key || HandballIdentity.teamIdentityKey(c.name), c]));
  const prevTeamByScope = new Map((prev?.teams || []).map(t => [
    [t.clubKey || HandballIdentity.teamIdentityKey(t.clubName || t.name), normalizeEscalao(t.escalao), t.variant || ""].join("|"), t]));

  const ensureTeam = (rawName, rawEscalao, meta = {}) => {
    if (!clean(rawName) && !meta.clubName) return null;
    const base = teamEntityFor(rawName, rawEscalao, meta);
    const context = ensureCountrySeason(meta);
    const prevClub = prevClubByKey.get(base.clubKey);
    const prevTeam = prevTeamByScope.get([base.clubKey, base.escalao, base.variant].join("|"));
    const clubId = clean(meta.clubId) || prevClub?.id || base.clubId;
    const teamEntityId = clean(meta.teamEntityId) || prevTeam?.id || base.teamEntityId;
    let club = clubs.get(clubId);
    if (!club) {
      club = { id: clubId, key: base.clubKey, name: prevClub?.name || base.clubName,
        countryId: context.country.id, countryCode: context.country.code,
        countryName: context.country.name,
        aliases: [...new Set([...(prevClub?.aliases || []),
          ...(meta.source === "anterior" ? [] : [clean(rawName)])].filter(Boolean))],
        teamIds: [], sources: [] };
      clubs.set(clubId, club);
    }
    if (base.clubName.length > club.name.length &&
        HandballIdentity.sameTeamIdentity(base.clubName, club.name)) club.name = base.clubName;
    if (meta.source !== "anterior" && clean(rawName) &&
        !club.aliases.includes(clean(rawName))) club.aliases.push(clean(rawName));
    if (meta.source && !club.sources.includes(meta.source)) club.sources.push(meta.source);
    let team = teams.get(teamEntityId);
    if (!team) {
      team = { id: teamEntityId, clubId, clubKey: base.clubKey, clubName: club.name,
        countryId: context.country.id, countryCode: context.country.code,
        countryName: context.country.name,
        name: "", escalao: base.escalao, escalaoBase: base.escalaoBase,
        genero: base.genero, gender: base.genero,
        generoLabel: base.generoLabel, variant: base.variant,
        aliases: [...new Set([...(prevTeam?.aliases || []),
          ...(meta.source === "anterior" ? [] : [clean(rawName)])].filter(Boolean))],
        seasons: [...new Set(prevTeam?.seasons || [])],
        competitions: [],
        competitionIds: [], phaseIds: [], participationIds: [], sources: [] };
      teams.set(teamEntityId, team);
    }
    team.clubName = club.name;
    team.name = (club.name + " " + team.escalao + (team.variant ? " " + team.variant : "")).trim();
    if (meta.source !== "anterior" && clean(rawName) &&
        !team.aliases.includes(clean(rawName))) team.aliases.push(clean(rawName));
    const season = seasonClean(meta.season);
    if (season && !team.seasons.includes(season)) team.seasons.push(season);
    if (meta.source && !team.sources.includes(meta.source)) team.sources.push(meta.source);
    if (!club.teamIds.includes(teamEntityId)) club.teamIds.push(teamEntityId);
    if (!team.genero && base.genero) { team.genero = base.genero;
      team.gender = base.genero; team.generoLabel = base.generoLabel; }
    return { club, team, clubId, clubName: club.name, teamEntityId,
      teamEntityName: team.name, escalao: team.escalao,
      escalaoBase: team.escalaoBase, genero: team.genero, gender: team.genero,
      generoLabel: team.generoLabel, variant: team.variant,
      countryId: context.country.id, countryCode: context.country.code,
      countryName: context.country.name, season: context.season,
      seasonId: context.seasonRow?.id || "" };
  };

  const ensureCompetition = (rawCompetition, meta = {}) => {
    if (!clean(rawCompetition || meta.competition || meta.campeonato)) return null;
    const parsed = parseCompetition(rawCompetition, meta);
    ensureCountrySeason({ ...meta, season: parsed.season });
    let competition = competitions.get(parsed.competitionId);
    if (!competition) {
      competition = { id: parsed.competitionId, countryId: parsed.country.id,
        countryCode: parsed.country.code, countryName: parsed.country.name,
        season: parsed.season, seasonId: parsed.season ?
          "epoca:" + slug(parsed.country.code || parsed.country.name) + ":" + parsed.season : "",
        escalao: parsed.escalao, escalaoBase: escalaoBase(parsed.escalao),
        genero: normalizeGenero(meta.genero || meta.gender, parsed.escalao),
        code: parsed.code, name: parsed.name, kind: parsed.kind,
        competitionKind: parsed.kind, stageKind: parsed.stageKind,
        aliases: [], officialId: meta.officialCompetitionId || meta.prova || meta.fpaProvaId || null,
        phaseIds: [], sources: [] };
      competitions.set(competition.id, competition);
    }
    competition.kind = parsed.kind; competition.competitionKind = parsed.kind;
    competition.stageKind = parsed.stageKind;
    if (!competition.code && parsed.code) competition.code = parsed.code;
    if (parsed.label && !competition.aliases.includes(parsed.label)) competition.aliases.push(parsed.label);
    if (parsed.name.length > competition.name.length) competition.name = parsed.name;
    if ((meta.officialCompetitionId || meta.prova || meta.fpaProvaId) && !competition.officialId)
      competition.officialId = meta.officialCompetitionId || meta.prova || meta.fpaProvaId;
    if (meta.source && !competition.sources.includes(meta.source)) competition.sources.push(meta.source);
    if (meta.competitionOnly) return { competition, phase: null, parsed };
    let phase = phases.get(parsed.phaseId);
    if (!phase) {
      phase = { id: parsed.phaseId, competitionId: competition.id,
        countryId: parsed.country.id, countryName: parsed.country.name,
        season: parsed.season, escalao: parsed.escalao,
        escalaoBase: escalaoBase(parsed.escalao),
        genero: normalizeGenero(meta.genero || meta.gender, parsed.escalao),
        name: parsed.phaseName, zone: parsed.zone, label: parsed.phaseLabel,
        kind: parsed.kind, competitionKind: parsed.kind,
        stageKind: parsed.stageKind, eliminatoria: parsed.eliminatoria,
        eliminatoriaKey: parsed.eliminatoriaKey,
        eliminatoriaOrder: parsed.eliminatoriaOrder,
        officialId: meta.officialPhaseId || (typeof meta.fase === "number" ? meta.fase : null),
        sources: [] };
      phases.set(phase.id, phase);
    }
    if ((meta.officialPhaseId || typeof meta.fase === "number") && !phase.officialId)
      phase.officialId = meta.officialPhaseId || meta.fase;
    if (meta.source && !phase.sources.includes(meta.source)) phase.sources.push(meta.source);
    if (!competition.phaseIds.includes(phase.id)) competition.phaseIds.push(phase.id);
    return { competition, phase, parsed };
  };
  const ensureParticipation = (ent, rawCompetition, meta = {}) => {
    if (!ent) return null;
    const found = ensureCompetition(rawCompetition, { ...meta,
      escalao: meta.escalao || ent.escalao });
    if (!found) return null;
    const id = "participacao:" + slug(ent.teamEntityId) + ":" + slug(found.phase.id);
    let row = participations.get(id);
    if (!row) {
      row = { id, countryId: found.competition.countryId,
        countryName: found.competition.countryName, season: found.competition.season,
        seasonId: found.competition.seasonId, clubId: ent.clubId, clubName: ent.clubName,
        teamEntityId: ent.teamEntityId, teamEntityName: ent.teamEntityName,
        escalao: ent.escalao, escalaoBase: ent.escalaoBase,
        genero: ent.genero, gender: ent.genero,
        competitionId: found.competition.id,
        competitionCode: found.competition.code, competitionName: found.competition.name,
        phaseId: found.phase.id, phaseName: found.phase.name, zone: found.phase.zone,
        phaseLabel: found.phase.label, kind: found.competition.kind,
        competitionKind: found.competition.kind,
        stageKind: found.phase.stageKind,
        eliminatoria: found.phase.eliminatoria || "",
        eliminatoriaOrder: found.phase.eliminatoriaOrder ?? null,
        sources: [] };
      participations.set(id, row);
    }
    if (meta.source && !row.sources.includes(meta.source)) row.sources.push(meta.source);
    const team = teams.get(ent.teamEntityId);
    if (team) {
      if (!team.competitions.includes(found.competition.name)) team.competitions.push(found.competition.name);
      if (!team.competitionIds.includes(found.competition.id)) team.competitionIds.push(found.competition.id);
      if (!team.phaseIds.includes(found.phase.id)) team.phaseIds.push(found.phase.id);
      if (!team.participationIds.includes(id)) team.participationIds.push(id);
    }
    return { ...found, participation: row };
  };
  const addMembership = (cipa, rawName, rawEscalao, meta = {}) => {
    const id = clean(cipa);
    if (!id || (store?.deletedAtletas || {})[id]) return null;
    const ent = ensureTeam(rawName, rawEscalao, meta);
    if (!ent) return null;
    const season = seasonClean(meta.season);
    const key = [id, ent.teamEntityId, season].join("|");
    let row = memberships.get(key);
    if (!row) {
      row = { id: "membership:" + slug(id) + ":" + slug(ent.teamEntityId) + (season ? ":" + season : ""),
        cipa: id, clubId: ent.clubId, clubName: ent.clubName,
        teamEntityId: ent.teamEntityId, teamEntityName: ent.teamEntityName,
        escalao: ent.escalao, escalaoBase: ent.escalaoBase,
        genero: ent.genero, gender: ent.genero, season,
        numero: meta.numero ?? null, posicao: clean(meta.posicao),
        nome: clean(meta.nome), sources: [] };
      memberships.set(key, row);
    }
    if (meta.numero != null && meta.numero !== "") row.numero = Number(meta.numero);
    if (clean(meta.posicao) && !row.posicao) row.posicao = clean(meta.posicao);
    if (clean(meta.nome) && !row.nome) row.nome = clean(meta.nome);
    if (meta.source && !row.sources.includes(meta.source)) row.sources.push(meta.source);
    return row;
  };

  const mine = clean(store?.minhaEquipa);
  (store?.equipas || []).forEach(t => {
    const ent = ensureTeam(t?.name, t?.escalao,
      { season: t?.season, competition: t?.competition, source: "catalogo",
        countryId: t?.countryId, countryCode: t?.countryCode, countryName: t?.countryName,
        clubId: t?.clubId, clubName: t?.clubName, teamEntityId: t?.teamEntityId,
        variant: t?.variant, genero: t?.genero || t?.gender });
    ensureParticipation(ent, t?.competition, { season: t?.season, escalao: t?.escalao,
      countryId: t?.countryId, countryCode: t?.countryCode, countryName: t?.countryName,
      phaseName: t?.phaseName, zone: t?.zone, phaseLabel: t?.phaseLabel,
      eliminatoria: t?.eliminatoria, competitionCode: t?.competitionCode,
      competitionName: t?.competitionName, source: "catalogo" });
  });
  (store?.games || []).filter(g => !g?.teste).forEach(g => {
    const meta = { season: g?.season, competition: g?.competition, source: "jogo",
      countryId: g?.countryId, countryCode: g?.countryCode, countryName: g?.countryName,
      phaseName: g?.phaseName, zone: g?.zone, phaseLabel: g?.phaseLabel,
      eliminatoria: g?.eliminatoria, competitionCode: g?.competitionCode,
      competitionName: g?.competitionName,
      officialCompetitionId: g?.fpaProvaId };
    const homeEnt = ensureTeam(g?.teamName, g?.escalao, { ...meta, clubId: g?.clubId,
      clubName: g?.clubName, teamEntityId: g?.teamEntityId, genero: g?.genero || g?.gender });
    const oppEnt = ensureTeam(g?.oppName, g?.escalao, { ...meta, clubId: g?.oppClubId,
      clubName: g?.oppClubName, teamEntityId: g?.oppTeamEntityId, genero: g?.oppGenero || g?.genero || g?.gender });
    ensureParticipation(homeEnt, g?.competition, meta);
    ensureParticipation(oppEnt, g?.competition, meta);
    [["MinhaEquipa", g?.teamName], ["Adversário", g?.oppName]].forEach(([side, name]) =>
      (g?.rosters?.[side] || []).forEach(pl => {
        if (Array.isArray(pl) && pl[2]) addMembership(pl[2], name, g?.escalao,
          { ...meta, numero: pl[0], nome: pl[1], posicao: pl[3] || "",
          source: "plantel-jogo" });
      }));
  });
  Object.entries(store?.atletas || {}).forEach(([cipa, a]) => {
    (a?.inscricoes || []).forEach(i => {
      addMembership(cipa, i?.equipa, i?.escalao,
        { season: i?.epoca, competition: i?.campeonato, numero: i?.numero,
          posicao: i?.posicao, teamEntityId: i?.teamEntityId,
          clubId: i?.clubId, nome: a?.nomeCurto || a?.nome,
          source: "inscricao" });
      ensureParticipation(ensureTeam(i?.equipa, i?.escalao,
        { season: i?.epoca, source: "inscricao" }), i?.campeonato,
        { season: i?.epoca, escalao: i?.escalao, phaseName: i?.faseNome,
          zone: i?.zona, phaseLabel: i?.phaseLabel,
          eliminatoria: i?.eliminatoria, source: "inscricao" });
    });
  });
  (store?.treinos || []).forEach(s => {
    ensureTeam(s?.teamName, s?.escalao, { season: s?.season, source: "treino",
      clubId: s?.clubId, clubName: s?.clubName, teamEntityId: s?.teamEntityId });
    (s?.presencas || []).forEach(p => {
      if (p?.cipa) addMembership(p.cipa, s?.teamName, s?.escalao,
        { season: s?.season, numero: p.numero, nome: p.nome, source: "treino" });
    });
  });
  (store?.recuperacao?.records || []).forEach(r => {
    ensureTeam(r?.team, r?.escalao, { source: "recuperacao", clubId: r?.clubId,
      clubName: r?.clubName, teamEntityId: r?.teamEntityId });
    if (r?.cipa) addMembership(r.cipa, r.team, r.escalao,
      { season: r.season || seasonFromDate(r.date), numero: r.numero,
        nome: r.nome, source: "recuperacao" });
  });
  (store?.gestao?.events || []).forEach(e => ensureTeam(e?.teamName, e?.escalao,
    { season: e?.season, source: "gestao", clubId: e?.clubId,
      clubName: e?.clubName, teamEntityId: e?.teamEntityId,
      countryId: e?.countryId, countryName: e?.countryName, genero: e?.genero || e?.gender }));
  (store?.playbook?.plays || []).forEach(p => ensureTeam(p?.team, p?.escalao,
    { season: p?.season, source: "playbook", clubId: p?.clubId,
      clubName: p?.clubName, teamEntityId: p?.teamEntityId }));
  Object.entries(store?.fap?.escaloes || {}).forEach(([key, esc]) => {
    const escalao = normalizeEscalao(esc?.label || esc?.escalao, key);
    const season = seasonClean(esc?.epoca || esc?.season);
    const competition = clean(esc?.competicao || esc?.competition);
    const fapMeta = { season, competition, source: "fap",
      countryId: esc?.countryId, countryCode: esc?.countryCode,
      countryName: esc?.countryName || esc?.pais, phaseName: esc?.faseNome,
      zone: esc?.zona, phaseLabel: esc?.phaseLabel, fase: esc?.fase,
      eliminatoria: esc?.eliminatoria,
      officialCompetitionId: esc?.prova };
    (esc?.equipas || []).forEach(ft => {
      const ent = ensureTeam(ft?.nome || ft?.name, escalao, fapMeta);
      const part = ensureParticipation(ent, competition, { ...fapMeta, escalao });
      if (!ent) return;
      const fkey = [key, ent.teamEntityId, season].join("|");
      fapTeams.set(fkey, { id: "fap-equipa:" + slug(key) + ":" + slug(ent.teamEntityId) +
        (season ? ":" + season : ""), escalaoKey: key, escalao,
        escalaoBase: ent.escalaoBase, genero: ent.genero, gender: ent.genero,
        officialName: clean(ft?.nome || ft?.name), clubId: ent.clubId,
        clubName: ent.clubName, teamEntityId: ent.teamEntityId,
        teamEntityName: ent.teamEntityName, season, competition,
        countryId: ent.countryId, countryName: ent.countryName,
        competitionId: part?.competition.id || "", phaseId: part?.phase.id || "",
        competitionKind: part?.competition.kind || "",
        stageKind: part?.phase.stageKind || "",
        phaseName: part?.phase.name || "", zone: part?.phase.zone || "",
        eliminatoria: part?.phase.eliminatoria || "",
        eliminatoriaOrder: part?.phase.eliminatoriaOrder ?? null,
        phaseLabel: part?.phase.label || "", participationId: part?.participation.id || "",
        athletes: Array.isArray(ft?.plantel) ? ft.plantel.length : 0 });
      (ft?.plantel || []).forEach(pl => {
        if (pl?.cipa) addMembership(pl.cipa, ft?.nome || ft?.name, escalao,
          { season, competition, numero: pl.numero,
            posicao: pl.posicao || pl.posicaoFap,
            nome: pl.nomeCurto || pl.nome, source: "fap" });
      });
    });
    [...(esc?.calendario || []), ...(esc?.jogos || [])].forEach(f => {
      const meta = { ...fapMeta, season: seasonClean(f?.epoca || f?.season) || season,
        competition: clean(f?.competicao || f?.competition) || competition,
        phaseName: f?.faseNome || f?.phaseName || fapMeta.phaseName,
        zone: f?.zona || f?.zone || fapMeta.zone,
        phaseLabel: f?.phaseLabel || fapMeta.phaseLabel,
        eliminatoria: f?.eliminatoria || fapMeta.eliminatoria,
        jornada: f?.jornada,
        competitionCode: f?.competitionCode || f?.codigoCompeticao,
        source: "calendario-fap" };
      ensureParticipation(ensureTeam(f?.casa, escalao, meta), meta.competition,
        { ...meta, escalao });
      ensureParticipation(ensureTeam(f?.fora, escalao, meta), meta.competition,
        { ...meta, escalao });
    });
  });
  if (mine) {
    const mineKey = HandballIdentity.teamIdentityKey(mine);
    const evidenced = [...teams.values()].filter(t => t.clubKey === mineKey ||
      HandballIdentity.sameTeamIdentity(t.clubName, mine) ||
      (t.aliases || []).some(a => HandballIdentity.sameTeamIdentity(a, mine)));
    if (!evidenced.length) ensureTeam(mine, "Escalão desconhecido",
      { source: "minha-equipa" });
    else evidenced.filter(t => (t.aliases || []).some(a =>
      HandballIdentity.sameTeamIdentity(a, mine)) ||
      t.variant === splitTeamName(mine, t.escalao).variant)
      .forEach(t => ensureTeam(mine, t.escalao,
        { source: "minha-equipa", variant: t.variant }));
  }
  (prev?.memberships || []).forEach(m => {
    if (!m?.cipa || (store?.deletedAtletas || {})[m.cipa]) return;
    const ent = teamEntityFor(m.clubName || m.teamEntityName, m.escalao, m);
    const key = [clean(m.cipa), m.teamEntityId || ent.teamEntityId,
      seasonClean(m.season)].join("|");
    if (memberships.has(key)) return;
    addMembership(m.cipa, m.clubName || m.teamEntityName, m.escalao,
      { season: m.season, numero: m.numero, posicao: m.posicao,
        nome: m.nome, source: "anterior",
        clubId: m.clubId, clubName: m.clubName, teamEntityId: m.teamEntityId,
        teamEntityName: m.teamEntityName,
        variant: m.variant || (String(m.teamEntityName || "").match(/\s([AB])$/) || [])[1] ||
          (String(m.teamEntityId || "").match(/:([ab])$/) || [])[1] || "" });
  });

  const deferredGenericPhases = [], deferredGenericParts = [];
  (prev?.competitions || []).forEach(c => {
    const found = ensureCompetition(c.name, { season: c.season, escalao: c.escalao,
      countryId: c.countryId, countryCode: c.countryCode, countryName: c.countryName,
      competitionCode: c.code, competitionEntityId: c.id,
      officialCompetitionId: c.officialId, competitionOnly: true,
      source: "anterior" });
    (prev?.phases || []).filter(ph => ph.competitionId === c.id).forEach(ph => {
      const meta = { season: ph.season || c.season,
        escalao: ph.escalao || c.escalao, countryId: ph.countryId || c.countryId,
        countryName: ph.countryName || c.countryName, competitionCode: c.code,
        competitionEntityId: c.id, phaseEntityId: ph.id, phaseName: ph.name,
        zone: ph.zone, phaseLabel: ph.label, eliminatoria: ph.eliminatoria,
        officialPhaseId: ph.officialId, source: "anterior" };
      const parsed = parseCompetition(c.name, meta);
      if (!parsed.phaseLabel) deferredGenericPhases.push([c.name, meta]);
      else ensureCompetition(c.name, meta);
    });
    return found;
  });
  const prevParts = [...(prev?.participations || [])].sort((a, b) =>
    (a.phaseLabel || a.eliminatoria ? 0 : 1) -
    (b.phaseLabel || b.eliminatoria ? 0 : 1));
  prevParts.forEach(row => {
    const ent = ensureTeam(row.clubName || row.teamEntityName, row.escalao,
      { season: row.season, countryId: row.countryId, countryName: row.countryName,
        clubId: row.clubId, clubName: row.clubName, teamEntityId: row.teamEntityId,
        source: "anterior" });
    const meta = { season: row.season,
      escalao: row.escalao, countryId: row.countryId, countryName: row.countryName,
      competitionCode: row.competitionCode, competitionEntityId: row.competitionId,
      phaseEntityId: row.phaseId, phaseName: row.phaseName, zone: row.zone,
      phaseLabel: row.phaseLabel, eliminatoria: row.eliminatoria,
      source: "anterior" };
    const parsed = parseCompetition(row.competitionName, meta);
    if (!parsed.phaseLabel) deferredGenericParts.push([ent, row.competitionName, meta]);
    else ensureParticipation(ent, row.competitionName, meta);
  });
  // Etapa genérica antiga ("Eliminatórias"/por definir) só sobrevive
  // se não houver etapa específica da mesma competição/equipa: com
  // eliminatória conhecida no jogo, a genérica é duplicado, não dado.
  deferredGenericParts.forEach(([ent, compName, meta]) => {
    const parsed = parseCompetition(compName, meta);
    const specific = [...participations.values()].some(r =>
      r.teamEntityId === ent.teamEntityId &&
      r.competitionId === parsed.competitionId && r.phaseLabel);
    if (!specific) ensureParticipation(ent, compName, meta);
  });
  deferredGenericPhases.forEach(([compName, meta]) => {
    const parsed = parseCompetition(compName, meta);
    const specific = [...phases.values()].some(ph =>
      ph.competitionId === parsed.competitionId && ph.label);
    if (!specific) ensureCompetition(compName, meta);
  });
  // Participação/fase de etapa desconhecida vinda de catálogo,
  // inscrição ou FAP não duplica a específica da mesma equipa.
  {
    const specificPart = new Map();
    [...participations.values()].filter(r => r.phaseLabel).forEach(r =>
      specificPart.set(r.teamEntityId + "|" + r.competitionId, r));
    [...participations.entries()].forEach(([id, r]) => {
      if (!r.phaseLabel && specificPart.has(r.teamEntityId + "|" + r.competitionId))
        participations.delete(id);
    });
    const referenced = new Set([...participations.values()].map(r => r.phaseId));
    [...phases.entries()].forEach(([id, ph]) => {
      if (!ph.label && !referenced.has(id) &&
          [...phases.values()].some(x => x.competitionId === ph.competitionId && x.label))
        phases.delete(id);
    });
    fapTeams.forEach(r => {
      if (r.phaseLabel) return;
      const specific = specificPart.get(r.teamEntityId + "|" + r.competitionId);
      if (!specific) return;
      r.phaseId = specific.phaseId; r.phaseName = specific.phaseName;
      r.zone = specific.zone; r.phaseLabel = specific.phaseLabel;
      r.eliminatoria = specific.eliminatoria || "";
      r.eliminatoriaOrder = specific.eliminatoriaOrder ?? null;
      r.stageKind = specific.stageKind || r.stageKind;
      r.participationId = specific.id;
    });
  }
  const countryRows = [...countries.values()].sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const seasonRows = [...seasons.values()].sort((a, b) =>
    a.countryName.localeCompare(b.countryName, "pt") || b.season.localeCompare(a.season));
  const competitionRows = [...competitions.values()].sort((a, b) =>
    a.countryName.localeCompare(b.countryName, "pt") || b.season.localeCompare(a.season) ||
    a.escalao.localeCompare(b.escalao, "pt") || a.name.localeCompare(b.name, "pt"));
  const phaseRows = [...phases.values()].sort((a, b) =>
    a.competitionId.localeCompare(b.competitionId) ||
    compareStageLabels(a.label, b.label));
  const participationRows = [...participations.values()].sort((a, b) =>
    a.countryName.localeCompare(b.countryName, "pt") || b.season.localeCompare(a.season) ||
    a.teamEntityName.localeCompare(b.teamEntityName, "pt") ||
    a.competitionName.localeCompare(b.competitionName, "pt") ||
    compareStageLabels(a.phaseLabel, b.phaseLabel));
  participationRows.forEach(row => { const c = competitions.get(row.competitionId);
    if (c) row.competitionName = c.name; });
  competitionRows.forEach(c => { c.phaseIds = phaseRows.filter(ph =>
    ph.competitionId === c.id).map(ph => ph.id); });
  const clubRows = [...clubs.values()].sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const teamRows = [...teams.values()].sort((a, b) =>
    a.clubName.localeCompare(b.clubName, "pt") || a.escalao.localeCompare(b.escalao, "pt") ||
    a.variant.localeCompare(b.variant));
  clubRows.forEach(c => { c.teamIds = teamRows.filter(t => t.clubId === c.id).map(t => t.id); });
  teamRows.forEach(t => { t.competitions.sort((a, b) => a.localeCompare(b, "pt"));
    t.competitionIds.sort(); t.phaseIds.sort(); t.participationIds.sort(); });
  [countryRows, clubRows, teamRows, competitionRows, phaseRows,
    participationRows, [...memberships.values()]].flat().forEach(row => {
      if (Array.isArray(row.sources) && row.sources.length > 1)
        row.sources = row.sources.filter(x => x !== "anterior"); });
  const membershipRows = [...memberships.values()].sort((a, b) =>
    String(a.cipa).localeCompare(String(b.cipa)) ||
    a.teamEntityName.localeCompare(b.teamEntityName, "pt") || a.season.localeCompare(b.season));
  const counts = { ...sourceCounts(store), countries: countryRows.length,
    seasons: seasonRows.length, clubs: clubRows.length,
    teams: teamRows.length, memberships: membershipRows.length,
    competitions: competitionRows.length, phases: phaseRows.length,
    participations: participationRows.length,
    athletes: Object.keys(store?.atletas || {}).length,
    migrationPreserved: true };
  const stamps = [...(store?.games || []).map(g => g?.updatedAt),
    ...(store?.treinos || []).map(t => t?.updatedAt)].filter(Boolean).sort();
  const collections = { countries: countryRows, seasons: seasonRows, clubs: clubRows,
    teams: teamRows, competitions: competitionRows, phases: phaseRows,
    memberships: membershipRows, participations: participationRows };
  const prevForManual = normalizeManualStageRows(prev, collections);
  const manualResult = applyManualOrganization({ collections, fapTeams,
    prev: prevForManual, store, counts });
  const c = manualResult.collections;
  return { version: ORGANIZATION_VERSION, countries: c.countries,
    seasons: c.seasons, clubs: c.clubs, teams: c.teams,
    memberships: c.memberships, competitions: c.competitions,
    phases: c.phases, participations: c.participations,
    escaloes: manualResult.escaloes, manual: manualResult.manual,
    deleted: manualResult.deleted, audit: manualResult.audit,
    fapTeams: manualResult.fapRows, counts: manualResult.finalCounts,
    migratedAt: prev?.migratedAt || stamps[stamps.length - 1] || null };
}

export function normalizeOrganization(input, store) {
  if (store && typeof store === "object") return deriveOrganization(store, input);
  if (!input || typeof input !== "object") return emptyOrganization();
  return deriveOrganization({ games: [], atletas: {}, treinos: [], equipas: [],
    organizacao: input }, input);
}

export function applyOrganization(store) {
  if (!store || typeof store !== "object") return emptyOrganization();
  const before = sourceCounts(store);
  const org = deriveOrganization(store, store.organizacao);
  const byNameEscalao = (name, escalao, explicitId) => {
    if (explicitId) {
      const hit = org.teams.find(t => t.id === explicitId);
      if (hit) return hit;
    }
    const ent = teamEntityFor(name, escalao);
    return org.teams.find(t => t.clubKey === ent.clubKey &&
      t.escalao === ent.escalao && (t.variant || "") === ent.variant) || null;
  };
  const annotate = (row, name, escalao, prefix = "") => {
    const team = byNameEscalao(name, escalao,
      row?.[prefix + "teamEntityId"] || row?.teamEntityId);
    if (!team) return null;
    row[prefix + "countryId"] = team.countryId || DEFAULT_COUNTRY.id;
    row[prefix + "countryCode"] = team.countryCode ||
      ((team.countryId || DEFAULT_COUNTRY.id) === DEFAULT_COUNTRY.id ? DEFAULT_COUNTRY.code : "");
    row[prefix + "countryName"] = team.countryName || DEFAULT_COUNTRY.name;
    row[prefix + "clubId"] = team.clubId;
    row[prefix + "clubName"] = team.clubName;
    row[prefix + "teamEntityId"] = team.id;
    row[prefix + "teamEntityName"] = team.name;
    row[prefix + "escalaoBase"] = team.escalaoBase;
    row[prefix + "genero"] = team.genero;
    row[prefix + "gender"] = team.genero;
    return team;
  };
  (store.games || []).forEach(g => {
    annotate(g, g.teamName, g.escalao);
    const opp = byNameEscalao(g.oppName, g.escalao, g.oppTeamEntityId);
    if (opp) { g.oppCountryId = opp.countryId; g.oppCountryName = opp.countryName;
      g.oppClubId = opp.clubId; g.oppClubName = opp.clubName;
      g.oppTeamEntityId = opp.id; g.oppTeamEntityName = opp.name;
      g.oppEscalaoBase = opp.escalaoBase; g.oppGenero = opp.genero; }
    const parsed = parseCompetition(g.competition, { season: g.season,
      escalao: g.escalao, countryId: g.countryId, countryCode: g.countryCode,
      countryName: g.countryName, phaseName: g.phaseName, zone: g.zone,
      phaseLabel: g.phaseLabel, eliminatoria: g.eliminatoria,
      competitionCode: g.competitionCode,
      competitionName: g.competitionName,
      competitionEntityId: g.competitionEntityId,
      phaseEntityId: g.phaseEntityId,
      officialCompetitionId: g.fpaProvaId });
    const competition = org.competitions.find(c => c.id === parsed.competitionId);
    const phase = org.phases.find(ph => ph.id === parsed.phaseId);
    g.countryId = parsed.country.id; g.countryCode = parsed.country.code;
    g.countryName = parsed.country.name;
    g.seasonId = parsed.season ? "epoca:" + slug(parsed.country.code || parsed.country.name) +
      ":" + parsed.season : "";
    g.competitionEntityId = competition?.id || parsed.competitionId;
    g.competitionCode = competition?.code || parsed.code;
    g.competitionName = competition?.name || parsed.name;
    g.competitionKind = competition?.kind || parsed.kind;
    g.stageKind = phase?.stageKind || parsed.stageKind;
    g.phaseEntityId = phase?.id || parsed.phaseId;
    g.phaseName = phase?.name ?? parsed.phaseName;
    g.zone = phase?.zone ?? parsed.zone;
    g.eliminatoria = phase?.eliminatoria ?? parsed.eliminatoria;
    g.eliminatoriaOrder = phase?.eliminatoriaOrder ?? parsed.eliminatoriaOrder;
    g.phaseLabel = phase?.label ?? parsed.phaseLabel;
    const partFor = teamId => org.participations.find(row =>
      row.teamEntityId === teamId && row.phaseId === g.phaseEntityId)?.id || "";
    g.participationId = partFor(g.teamEntityId);
    g.oppParticipationId = partFor(g.oppTeamEntityId);
  });
  (store.treinos || []).forEach(s => annotate(s, s.teamName, s.escalao));
  (store.recuperacao?.records || []).forEach(r => annotate(r, r.team, r.escalao));
  (store.playbook?.plays || []).forEach(p => annotate(p, p.team, p.escalao));
  (store.gestao?.events || []).forEach(e => annotate(e, e.teamName, e.escalao));
  (store.equipas || []).forEach(t => { annotate(t, t.name, t.escalao);
    const parsed = parseCompetition(t.competition, { season: t.season,
      escalao: t.escalao, countryId: t.countryId, countryName: t.countryName,
      phaseName: t.phaseName, zone: t.zone, phaseLabel: t.phaseLabel,
      eliminatoria: t.eliminatoria, competitionCode: t.competitionCode,
      competitionName: t.competitionName,
      competitionEntityId: t.competitionEntityId,
      phaseEntityId: t.phaseEntityId });
    t.competitionEntityId = parsed.competitionId; t.competitionCode = parsed.code;
    t.competitionName = parsed.name; t.competitionKind = parsed.kind;
    t.stageKind = parsed.stageKind; t.phaseEntityId = parsed.phaseId;
    t.phaseName = parsed.phaseName; t.zone = parsed.zone;
    t.eliminatoria = parsed.eliminatoria;
    t.eliminatoriaOrder = parsed.eliminatoriaOrder;
    t.phaseLabel = parsed.phaseLabel;
    t.participationId = org.participations.find(row =>
      row.teamEntityId === t.teamEntityId && row.phaseId === parsed.phaseId)?.id || "";
  });
  // Legacy equipas[] nao manda sobre organizacao/tombstones: fusao antiga
  // (ex. rev56 local + rev57 Drive) nao ressuscita desconhecidas/duplicadas.
  if (Array.isArray(store.equipas)) {
    const live = new Set(org.teams.map(t => t.id)), byKey = new Map();
    store.equipas.filter(t => t && live.has(t.teamEntityId)).forEach(t => {
      const key = t.teamEntityId + "|" + (t.season || ""), old = byKey.get(key);
      const score = r => Object.keys(r).length + (r.logoUrl || r.logo ? 5 : 0) +
        (r.competition ? 2 : 0) + (r.aliases?.length || 0) + (r.cipas?.length || 0);
      if (!old || score(t) > score(old)) byKey.set(key, t);
    });
    store.equipas = [...byKey.values()].sort((a, b) =>
      String(a.clubName || a.name).localeCompare(String(b.clubName || b.name), "pt") ||
      String(a.escalao).localeCompare(String(b.escalao), "pt") ||
      String(a.season || "").localeCompare(String(b.season || "")));
  }
  Object.entries(store.atletas || {}).forEach(([cipa, a]) => {
    if (!a || typeof a !== "object") return;
    const rows = org.memberships.filter(m => String(m.cipa) === String(cipa));
    a.organizacao = { cipa: String(cipa),
      clubIds: [...new Set(rows.map(m => m.clubId))],
      teamEntityIds: [...new Set(rows.map(m => m.teamEntityId))],
      membershipIds: rows.map(m => m.id) };
  });
  if (store.coachOs && typeof store.coachOs === "object") {
    store.coachOs.organizacao = { version: ORGANIZATION_VERSION,
      countryId: DEFAULT_COUNTRY.id, countryName: DEFAULT_COUNTRY.name,
      minhaEquipa: clean(store.minhaEquipa),
      teamEntityIds: org.teams.filter(t => clean(store.minhaEquipa) &&
        HandballIdentity.sameTeamIdentity(t.clubName, store.minhaEquipa))
        .map(t => t.id) };
    Object.entries(store.coachOs.escaloes || {}).forEach(([key, row]) => {
      if (!row || typeof row !== "object") return;
      const escalao = normalizeEscalao("", key);
      const team = byNameEscalao(store.minhaEquipa, escalao, row.teamEntityId);
      if (team) { row.clubId = team.clubId; row.clubName = team.clubName;
        row.teamEntityId = team.id; row.teamEntityName = team.name; }
    });
  }
  const after = sourceCounts(store);
  org.counts = { ...org.counts, ...after,
    migrationPreserved: before.games === after.games && before.events === after.events &&
      before.athletes === after.athletes && before.trainings === after.trainings };
  store.organizacao = org;
  return org;
}

export function mergeOrganization(local, remote, store) {
  const unionRows = (a, b) => {
    const byId = new Map();
    [...(a || []), ...(b || [])].forEach(r => {
      if (!r?.id) return;
      const old = byId.get(r.id);
      if (!old || String(r.updatedAt || "") >= String(old.updatedAt || "")) byId.set(r.id, clone(r));
    });
    return [...byId.values()];
  };
  const manual = Object.fromEntries(ORGANIZATION_MANUAL_KEYS.map(k =>
    [k, unionRows(manualOf(local)[k], manualOf(remote)[k])]));
  const deleted = {};
  [...Object.keys(deletedOf(local)), ...Object.keys(deletedOf(remote))].forEach(type => {
    deleted[type] = {};
    [deletedOf(local)[type], deletedOf(remote)[type]].forEach(rows =>
      Object.entries(rows || {}).forEach(([id, row]) => {
        const old = deleted[type][id];
        if (!old || String(row?.deletedAt || "") >= String(old.deletedAt || ""))
          deleted[type][id] = clone(row);
      }));
  });
  const auditById = new Map();
  [...auditOf(local), ...auditOf(remote)].forEach(r => {
    if (r?.id) auditById.set(r.id, r); });
  const merged = { version: ORGANIZATION_VERSION, manual, deleted,
    audit: [...auditById.values()].sort((a, b) =>
      String(a.at || "").localeCompare(String(b.at || ""))),
    countries: [...(local?.countries || []), ...(remote?.countries || [])],
    seasons: [...(local?.seasons || []), ...(remote?.seasons || [])],
    clubs: [...(local?.clubs || []), ...(remote?.clubs || [])],
    teams: [...(local?.teams || []), ...(remote?.teams || [])],
    memberships: [...(local?.memberships || []), ...(remote?.memberships || [])],
    competitions: [...(local?.competitions || []), ...(remote?.competitions || [])],
    phases: [...(local?.phases || []), ...(remote?.phases || [])],
    participations: [...(local?.participations || []), ...(remote?.participations || [])],
    migratedAt: [local?.migratedAt, remote?.migratedAt].filter(Boolean).sort().pop() || null };
  return store ? deriveOrganization(store, merged) : normalizeOrganization(merged);
}

export function membershipsForAthlete(org, cipa) {
  return (org?.memberships || []).filter(m => String(m.cipa) === String(cipa));
}
export function teamsForClub(org, clubId) {
  return (org?.teams || []).filter(t => t.clubId === clubId);
}
export function participationsForTeam(org, teamEntityId) {
  return (org?.participations || []).filter(row => row.teamEntityId === teamEntityId);
}
export function competitionForGame(game, org) {
  const parsed = parseCompetition(game?.competition, { season: game?.season,
    escalao: game?.escalao, countryId: game?.countryId,
    countryName: game?.countryName, phaseName: game?.phaseName, zone: game?.zone,
    phaseLabel: game?.phaseLabel, eliminatoria: game?.eliminatoria,
    competitionCode: game?.competitionCode,
    competitionName: game?.competitionName,
    competitionEntityId: game?.competitionEntityId,
    phaseEntityId: game?.phaseEntityId });
  return { competition: (org?.competitions || []).find(c =>
      c.id === (game?.competitionEntityId || parsed.competitionId)) || null,
    phase: (org?.phases || []).find(ph =>
      ph.id === (game?.phaseEntityId || parsed.phaseId)) || null, parsed };
}
export function gamesForTeam(store, teamEntityId) {
  return (store?.games || []).filter(g =>
    g?.teamEntityId === teamEntityId || g?.oppTeamEntityId === teamEntityId);
}

export function physicalLoad(store, opts = {}) {
  const today = dateOnly(opts.today) || new Date().toISOString().slice(0, 10);
  const days = Math.max(1, Number(opts.days) || 14);
  const since = addDays(today, -(days - 1));
  const org = store?.organizacao?.teams ? store.organizacao : deriveOrganization(store || {});
  const onlyTeams = Array.isArray(opts.teamEntityIds) && opts.teamEntityIds.length
    ? new Set(opts.teamEntityIds) : null;
  const teamAllowed = id => !onlyTeams || onlyTeams.has(id);
  const rows = new Map();
  const rowFor = (cipa, numero, nome) => {
    const key = cipa ? "cipa:" + cipa : "nome:" + slug(nome || numero || "atleta");
    if (!rows.has(key)) rows.set(key, { key, cipa: cipa ? String(cipa) : null,
      numero: numero ?? null, nome: clean(nome), gameMinutes: 0,
      trainMinutes: 0, totalMinutes: 0, rpeLoad: 0, byTeam: {} });
    const row = rows.get(key);
    if (numero != null) row.numero = numero;
    if (clean(nome) && !row.nome) row.nome = clean(nome);
    return row;
  };
  const teamBucket = (row, teamEntityId, teamEntityName) => {
    const id = teamEntityId || "equipa:por-definir";
    if (!row.byTeam[id]) row.byTeam[id] = { teamEntityId: id,
      teamEntityName: teamEntityName || "Equipa por definir",
      gameMinutes: 0, trainMinutes: 0, totalMinutes: 0, rpeLoad: 0 };
    return row.byTeam[id];
  };
  (store?.games || []).filter(g => g?.finished && !g.teste && (!g.analiseVideo||g.analise?.propria) && !g.isTest &&
    dateOnly(g.date) >= since && dateOnly(g.date) <= today).forEach(g => {
    [["MinhaEquipa", g.teamEntityId, g.teamEntityName || g.teamName],
     ["Adversário", g.oppTeamEntityId, g.oppTeamEntityName || g.oppName]]
      .forEach(([side, teamId, teamName]) => {
        if (!teamAllowed(teamId)) return;
        const roster = g.rosters?.[side] || [];
        Object.entries(g.minutesByCourt?.[side] || {}).forEach(([key, sec]) => {
          const pl = roster.find(p => String(p[2] || p[1]) === String(key) ||
            String(p[1]) === String(key));
          const minutes = (Number(sec) || 0) / 60;
          if (!minutes) return;
          const row = rowFor(pl?.[2] || null, pl?.[0], pl?.[1] || key);
          const bucket = teamBucket(row, teamId, teamName);
          row.gameMinutes += minutes; bucket.gameMinutes += minutes;
        });
      });
  });
  (store?.treinos || []).filter(s => dateOnly(s?.date) >= since &&
    dateOnly(s?.date) <= today && teamAllowed(s?.teamEntityId))
    .forEach(s => (s.presencas || []).forEach(p => {
    if (!p?.presente) return;
    const minutes = Number(p.duracaoMin) || 0;
    const rpe = Math.round((Number(p.carga) || 0) * minutes);
    const row = rowFor(p.cipa, p.numero, p.nome);
    const bucket = teamBucket(row, s.teamEntityId, s.teamEntityName || s.teamName);
    row.trainMinutes += minutes; row.rpeLoad += rpe;
    bucket.trainMinutes += minutes; bucket.rpeLoad += rpe;
  }));
  const out = [...rows.values()].map(row => {
    Object.values(row.byTeam).forEach(b => {
      b.gameMinutes = Math.round(b.gameMinutes);
      b.trainMinutes = Math.round(b.trainMinutes);
      b.totalMinutes = b.gameMinutes + b.trainMinutes;
    });
    return { ...row, gameMinutes: Math.round(row.gameMinutes),
      trainMinutes: Math.round(row.trainMinutes),
      totalMinutes: Math.round(row.gameMinutes + row.trainMinutes),
      teamEntityIds: Object.keys(row.byTeam),
      memberships: row.cipa ? membershipsForAthlete(org, row.cipa) : [] };
  }).sort((a, b) => b.totalMinutes - a.totalMinutes || b.rpeLoad - a.rpeLoad);
  return { since, today, days, rows: opts.cipa
    ? out.filter(r => String(r.cipa || "") === String(opts.cipa)) : out };
}

function competitionFolder(found) {
  const code = found.competition?.code || found.parsed.code;
  return /^PO\d+$/.test(code || "") ? code :
    found.competition?.name || found.parsed.name;
}
export function cloudGamePathParts(game, org) {
  const ent = teamEntityFor(game?.teamName, game?.escalao,
    { clubId: game?.clubId, clubName: game?.clubName,
      teamEntityId: game?.teamEntityId, teamEntityName: game?.teamEntityName });
  const team = (org?.teams || []).find(t => t.id === ent.teamEntityId);
  const leafName = clean(game?.name).replace(/\s+—\s+J\d+$/, "") ||
    (clean(game?.teamName) + " x " + clean(game?.oppName)).trim();
  const leaf = clean(game?.date) + " - " + (clean(game?.jornada) || "Jogo") + " - " + leafName;
  const found = competitionForGame(game, org);
  return [found.parsed.country.name, clean(game?.season), team?.clubName || ent.clubName,
    team?.name || ent.teamEntityName,
    competitionFolder(found),
    (found.phase?.label || found.parsed.phaseLabel ||
      stageUnknownLabel(found.parsed.kind)).replace(/\//g, "-"), "Jogos", leaf];
}
export function cloudOpponentPathParts(game, org) {
  const ent = teamEntityFor(game?.oppName, game?.escalao,
    { clubId: game?.oppClubId, clubName: game?.oppClubName,
      teamEntityId: game?.oppTeamEntityId, teamEntityName: game?.oppTeamEntityName });
  const team = (org?.teams || []).find(t => t.id === ent.teamEntityId);
  const found = competitionForGame(game, org);
  return [found.parsed.country.name, clean(game?.season), team?.clubName || ent.clubName,
    team?.name || ent.teamEntityName,
    competitionFolder(found),
    (found.phase?.label || found.parsed.phaseLabel ||
      stageUnknownLabel(found.parsed.kind)).replace(/\//g, "-"), "Jogos"];
}

export function validateOrganization(org) {
  const errors = [], warnings = [];
  if (!org || typeof org !== "object") return { ok: false, errors: ["organizacao: nao e objecto"], warnings };
  if (Number(org.version || 0) > ORGANIZATION_VERSION)
    errors.push("organizacao: versao mais nova (" + org.version + ")");
  const clubIds = new Set(), teamIds = new Set();
  (org.clubs || []).forEach(c => {
    if (!c?.id || !c?.name) errors.push("organizacao: clube invalido");
    if (clubIds.has(c?.id)) errors.push("organizacao: clube duplicado " + c.id);
    clubIds.add(c?.id);
  });
  (org.teams || []).forEach(t => {
    if (!t?.id || !t?.clubId || !t?.escalao) errors.push("organizacao: equipa invalida");
    if (teamIds.has(t?.id)) errors.push("organizacao: equipa duplicada " + t.id);
    if (t?.clubId && clubIds.size && !clubIds.has(t.clubId))
      errors.push("organizacao: equipa sem clube " + t.id);
    teamIds.add(t?.id);
  });
  const seen = new Set();
  (org.memberships || []).forEach(m => {
    const key = [m?.cipa, m?.teamEntityId, m?.season || ""].join("|");
    if (!m?.cipa || !m?.teamEntityId) errors.push("organizacao: membership invalida");
    if (seen.has(key)) errors.push("organizacao: membership duplicada " + key);
    if (m?.teamEntityId && teamIds.size && !teamIds.has(m.teamEntityId))
      errors.push("organizacao: membership sem equipa " + key);
    seen.add(key);
  });
  const countryIds = new Set(), competitionIds = new Set(), phaseIds = new Set();
  (org.countries || []).forEach(c => {
    if (!c?.id || !c?.name) errors.push("organizacao: pais invalido");
    if (countryIds.has(c?.id)) errors.push("organizacao: pais duplicado " + c.id);
    countryIds.add(c?.id);
  });
  (org.competitions || []).forEach(c => {
    if (!c?.id || !c?.countryId || !c?.name)
      errors.push("organizacao: competicao invalida");
    if (competitionIds.has(c?.id)) errors.push("organizacao: competicao duplicada " + c.id);
    if (c?.countryId && countryIds.size && !countryIds.has(c.countryId))
      errors.push("organizacao: competicao sem pais " + c.id);
    competitionIds.add(c?.id);
  });
  (org.phases || []).forEach(ph => {
    if (!ph?.id || !ph?.competitionId) errors.push("organizacao: fase invalida");
    if (phaseIds.has(ph?.id)) errors.push("organizacao: fase duplicada " + ph.id);
    if (ph?.competitionId && competitionIds.size && !competitionIds.has(ph.competitionId))
      errors.push("organizacao: fase sem competicao " + ph.id);
    if (ph?.stageKind === "eliminatoria" && ph?.zone)
      errors.push("organizacao: eliminatoria com zona " + ph.id);
    if (/^eliminatorias$/i.test(String(ph?.label || ph?.name || "")))
      errors.push("organizacao: eliminatoria generica " + ph.id);
    phaseIds.add(ph?.id);
  });
  const participationSeen = new Set();
  (org.participations || []).forEach(row => {
    const key = [row?.teamEntityId, row?.phaseId].join("|");
    if (!row?.id || !row?.teamEntityId || !row?.competitionId || !row?.phaseId)
      errors.push("organizacao: participacao invalida");
    if (participationSeen.has(key)) errors.push("organizacao: participacao duplicada " + key);
    if (row?.teamEntityId && teamIds.size && !teamIds.has(row.teamEntityId))
      errors.push("organizacao: participacao sem equipa " + key);
    if (row?.phaseId && phaseIds.size && !phaseIds.has(row.phaseId))
      errors.push("organizacao: participacao sem fase " + key);
    participationSeen.add(key);
  });
  if (org.manual !== undefined && (typeof org.manual !== "object" || Array.isArray(org.manual)))
    errors.push("organizacao: manual invalido");
  if (org.deleted !== undefined && (typeof org.deleted !== "object" || Array.isArray(org.deleted)))
    errors.push("organizacao: deleted invalido");
  if (org.audit !== undefined && !Array.isArray(org.audit))
    errors.push("organizacao: audit invalido");
  if (org.escaloes !== undefined && !Array.isArray(org.escaloes))
    errors.push("organizacao: escaloes invalido");
  if (!(org.teams || []).length) warnings.push("organizacao: sem equipas derivadas");
  return { ok: !errors.length, errors, warnings,
    counts: { countries: (org.countries || []).length,
      seasons: (org.seasons || []).length, clubs: (org.clubs || []).length,
      teams: (org.teams || []).length, memberships: (org.memberships || []).length,
      competitions: (org.competitions || []).length,
      phases: (org.phases || []).length,
      participations: (org.participations || []).length } };
}

export function canonicalOrganization(org) {
  const strip = row => {
    const out = { ...(row || {}) };
    delete out.sources;
    ["aliases", "seasons", "competitions", "teamIds", "competitionIds",
      "phaseIds", "participationIds"].forEach(k => {
      if (Array.isArray(out[k])) out[k] = [...new Set(out[k])].sort((a, b) =>
        String(a).localeCompare(String(b), "pt"));
    });
    return out;
  };
  const clubs = (org?.clubs || []).map(c => { const out = strip(c);
    if (Array.isArray(out.aliases)) out.aliases = out.aliases.filter(a => a !== out.name);
    return out; });
  const teams = (org?.teams || []).map(strip);
  const memberships = (org?.memberships || []).map(strip);
  const countries = (org?.countries || []).map(strip);
  const seasons = (org?.seasons || []).map(strip);
  const competitions = (org?.competitions || []).map(strip);
  const phases = (org?.phases || []).map(strip);
  const participations = (org?.participations || []).map(strip);
  const manual = Object.fromEntries(ORGANIZATION_MANUAL_KEYS.map(k =>
    [k, (manualOf(org)[k] || []).map(strip).sort((a, b) =>
      String(a.id).localeCompare(String(b.id)))]));
  return { version: ORGANIZATION_VERSION, countries, seasons, clubs, teams,
    memberships, competitions, phases, participations,
    escaloes: (org?.escaloes || []).map(strip), manual,
    deleted: deletedOf(org), audit: auditOf(org),
    fapTeams: (org?.fapTeams || []).map(strip),
    counts: { countries: countries.length, seasons: seasons.length,
      clubs: clubs.length, teams: teams.length, memberships: memberships.length,
      competitions: competitions.length, phases: phases.length,
      participations: participations.length,
      athletes: Number(org?.counts?.athletes) || 0 },
    migratedAt: null };
}

export const HandballOrganization = Object.freeze({ ORGANIZATION_VERSION,
  ORGANIZATION_MANUAL_KEYS, DEFAULT_COUNTRY, countryFor, parseCompetition,
  TACA_ELIMINATORIAS, normalizeCupRound, competitionKindFor,
  stageFieldLabel, stageUnknownLabel, compareStageLabels, stageLabelFor,
  competitionLabel, calendarFixtureKey, calendarFixtureRows, emptyOrganization, emptyManualOrganization,
  organizationIdentityKeys, organizationTombstone,
  organizationTombstoneTarget, teamEntityFor,
  deriveOrganization, normalizeOrganization,
  applyOrganization, mergeOrganization, membershipsForAthlete, teamsForClub,
  participationsForTeam, competitionForGame, gamesForTeam, physicalLoad,
  cloudGamePathParts, cloudOpponentPathParts, validateOrganization,
  canonicalOrganization, officialKeyForEscalao });
