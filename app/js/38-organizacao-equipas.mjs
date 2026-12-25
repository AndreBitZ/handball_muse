// @ts-check
// Organizacao por equipas: clube -> equipas (escalao e atributo da equipa),
// atleta global por CIPA com memberships multiplas. Modulo puro: deriva a
// organizacao dos dados existentes sem apagar campos legados, para jogos,
// eventos, treinos e FAP antigos continuarem legiveis e contaveis.
import { normalizeEscalao, officialKeyForEscalao } from "./00f-ecra-escalao.mjs?v=v8.124.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.124.0";

export const ORGANIZATION_VERSION = 1;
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
  return { version: ORGANIZATION_VERSION, clubs: [], teams: [], memberships: [],
    fapTeams: [], counts: { clubs: 0, teams: 0, memberships: 0, athletes: 0,
      games: 0, events: 0, trainings: 0, migrationPreserved: true }, migratedAt: null };
}

function splitTeamName(rawName, rawEscalao) {
  let name = clean(rawName) || "Equipa por definir";
  const escalao = normalizeEscalao(rawEscalao) || "Escalão desconhecido";
  // O nome guardado pode ja trazer o escalao; o clube nao o repete.
  name = name.replace(/\b(s[ée]nior(?:es)?|sub\s*-?\s*(?:18|16|14|12))\s*(feminino|masculino)?\b/gi, " ")
    .replace(/\s+/g, " ").trim();
  let variant = "";
  const vm = name.match(/^(.*?)(?:\s+[-–]\s*|\s+)([AB])$/i);
  if (vm && vm[1].trim().length > 2) { name = vm[1].trim(); variant = vm[2].toUpperCase(); }
  if (!name) name = "Clube por definir";
  return { clubName: name, escalao, variant };
}

export function teamEntityFor(rawName, rawEscalao, opts = {}) {
  const rawParts = splitTeamName(rawName, rawEscalao);
  const parts = splitTeamName(opts.clubName || rawName, rawEscalao);
  if (!parts.variant && rawParts.variant) parts.variant = rawParts.variant;
  const clubKey = HandballIdentity.teamIdentityKey(parts.clubName) || slug(parts.clubName);
  const clubId = clean(opts.clubId) || "clube:" + slug(clubKey);
  const variant = clean(opts.variant || parts.variant).toUpperCase();
  const teamId = clean(opts.teamEntityId || opts.teamId) ||
    "equipa:" + slug(clubKey) + ":" + slug(parts.escalao) + (variant ? ":" + variant.toLowerCase() : "");
  const derivedName = (parts.clubName + " " + parts.escalao +
    (variant ? " " + variant : "")).trim();
  const storedName = clean(opts.teamEntityName || opts.displayName);
  const displayName = storedName && (!variant || storedName.endsWith(" " + variant))
    ? storedName : derivedName;
  return { clubId, clubKey, clubName: parts.clubName, teamEntityId: teamId,
    teamEntityName: displayName, escalao: parts.escalao, variant };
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

export function deriveOrganization(store, previous) {
  const prev = previous && typeof previous === "object" ? previous : store?.organizacao;
  const clubs = new Map(), teams = new Map(), memberships = new Map(), fapTeams = new Map();
  const prevClubByKey = new Map((prev?.clubs || []).map(c => [c.key || HandballIdentity.teamIdentityKey(c.name), c]));
  const prevTeamByScope = new Map((prev?.teams || []).map(t => [
    [t.clubKey || HandballIdentity.teamIdentityKey(t.clubName || t.name), normalizeEscalao(t.escalao), t.variant || ""].join("|"), t]));

  const ensureTeam = (rawName, rawEscalao, meta = {}) => {
    if (!clean(rawName) && !meta.clubName) return null;
    const base = teamEntityFor(rawName, rawEscalao, meta);
    const prevClub = prevClubByKey.get(base.clubKey);
    const prevTeam = prevTeamByScope.get([base.clubKey, base.escalao, base.variant].join("|"));
    const clubId = clean(meta.clubId) || prevClub?.id || base.clubId;
    const teamEntityId = clean(meta.teamEntityId) || prevTeam?.id || base.teamEntityId;
    let club = clubs.get(clubId);
    if (!club) {
      club = { id: clubId, key: base.clubKey, name: prevClub?.name || base.clubName,
        aliases: [...new Set([...(prevClub?.aliases || []), clean(rawName)].filter(Boolean))],
        teamIds: [], sources: [] };
      clubs.set(clubId, club);
    }
    // Nome de clube mais completo vence sobre a forma curta,
    // sem mudar o ID estavel derivado da identidade.
    if (base.clubName.length > club.name.length &&
        HandballIdentity.sameTeamIdentity(base.clubName, club.name)) club.name = base.clubName;
    if (clean(rawName) && !club.aliases.includes(clean(rawName))) club.aliases.push(clean(rawName));
    if (meta.source && !club.sources.includes(meta.source)) club.sources.push(meta.source);
    let team = teams.get(teamEntityId);
    if (!team) {
      team = { id: teamEntityId, clubId, clubKey: base.clubKey, clubName: club.name,
        name: "", escalao: base.escalao, variant: base.variant,
        aliases: [...new Set([...(prevTeam?.aliases || []), clean(rawName)].filter(Boolean))],
        seasons: [...new Set(prevTeam?.seasons || [])],
        competitions: [...new Set(prevTeam?.competitions || [])], sources: [] };
      teams.set(teamEntityId, team);
    }
    team.clubName = club.name;
    team.name = (club.name + " " + team.escalao + (team.variant ? " " + team.variant : "")).trim();
    if (clean(rawName) && !team.aliases.includes(clean(rawName))) team.aliases.push(clean(rawName));
    const season = seasonClean(meta.season);
    if (season && !team.seasons.includes(season)) team.seasons.push(season);
    if (clean(meta.competition) && !team.competitions.includes(clean(meta.competition)))
      team.competitions.push(clean(meta.competition));
    if (meta.source && !team.sources.includes(meta.source)) team.sources.push(meta.source);
    if (!club.teamIds.includes(teamEntityId)) club.teamIds.push(teamEntityId);
    return { club, team, clubId, clubName: club.name, teamEntityId,
      teamEntityName: team.name, escalao: team.escalao, variant: team.variant };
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
        escalao: ent.escalao, season, numero: meta.numero ?? null,
        nome: clean(meta.nome), sources: [] };
      memberships.set(key, row);
    }
    if (meta.numero != null && meta.numero !== "") row.numero = Number(meta.numero);
    if (clean(meta.nome) && !row.nome) row.nome = clean(meta.nome);
    if (meta.source && !row.sources.includes(meta.source)) row.sources.push(meta.source);
    return row;
  };

  const mine = clean(store?.minhaEquipa);
  (store?.equipas || []).forEach(t => ensureTeam(t?.name, t?.escalao,
    { season: t?.season, competition: t?.competition, source: "catalogo",
      clubId: t?.clubId, clubName: t?.clubName, teamEntityId: t?.teamEntityId,
      variant: t?.variant }));
  (store?.games || []).forEach(g => {
    const meta = { season: g?.season, competition: g?.competition, source: "jogo" };
    ensureTeam(g?.teamName, g?.escalao, { ...meta, clubId: g?.clubId,
      clubName: g?.clubName, teamEntityId: g?.teamEntityId });
    ensureTeam(g?.oppName, g?.escalao, { ...meta, clubId: g?.oppClubId,
      clubName: g?.oppClubName, teamEntityId: g?.oppTeamEntityId });
    [["MinhaEquipa", g?.teamName], ["Adversário", g?.oppName]].forEach(([side, name]) =>
      (g?.rosters?.[side] || []).forEach(pl => {
        if (Array.isArray(pl) && pl[2]) addMembership(pl[2], name, g?.escalao,
          { ...meta, numero: pl[0], nome: pl[1], source: "plantel-jogo" });
      }));
  });
  Object.entries(store?.atletas || {}).forEach(([cipa, a]) => {
    (a?.inscricoes || []).forEach(i => addMembership(cipa, i?.equipa, i?.escalao,
      { season: i?.epoca, competition: i?.campeonato, numero: i?.numero,
        nome: a?.nomeCurto || a?.nome, source: "inscricao" }));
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
  (store?.playbook?.plays || []).forEach(p => ensureTeam(p?.team, p?.escalao,
    { season: p?.season, source: "playbook", clubId: p?.clubId,
      clubName: p?.clubName, teamEntityId: p?.teamEntityId }));
  Object.entries(store?.fap?.escaloes || {}).forEach(([key, esc]) => {
    const escalao = normalizeEscalao(esc?.label || esc?.escalao, key);
    const season = seasonClean(esc?.epoca || esc?.season);
    const competition = clean(esc?.competicao || esc?.competition);
    (esc?.equipas || []).forEach(ft => {
      const ent = ensureTeam(ft?.nome || ft?.name, escalao,
        { season, competition, source: "fap" });
      if (!ent) return;
      const fkey = [key, ent.teamEntityId, season].join("|");
      fapTeams.set(fkey, { id: "fap-equipa:" + slug(key) + ":" + slug(ent.teamEntityId) +
        (season ? ":" + season : ""), escalaoKey: key, escalao,
        officialName: clean(ft?.nome || ft?.name), clubId: ent.clubId,
        clubName: ent.clubName, teamEntityId: ent.teamEntityId,
        teamEntityName: ent.teamEntityName, season, competition,
        athletes: Array.isArray(ft?.plantel) ? ft.plantel.length : 0 });
      (ft?.plantel || []).forEach(pl => {
        if (pl?.cipa) addMembership(pl.cipa, ft?.nome || ft?.name, escalao,
          { season, competition, numero: pl.numero,
            nome: pl.nomeCurto || pl.nome, source: "fap" });
      });
    });
    [...(esc?.calendario || []), ...(esc?.jogos || [])].forEach(f => {
      ensureTeam(f?.casa, escalao, { season, competition, source: "calendario-fap" });
      ensureTeam(f?.fora, escalao, { season, competition, source: "calendario-fap" });
    });
  });
  if (mine) {
    // Minha equipa prova o clube, nao inventa escaloes: so cria equipas
    // dos escaloes ja evidenciados; sem evidencia fica escalao desconhecido.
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
  // Memberships anteriores sem fonte actual nao se perdem numa migracao.
  (prev?.memberships || []).forEach(m => {
    if (!m?.cipa || (store?.deletedAtletas || {})[m.cipa]) return;
    const ent = teamEntityFor(m.clubName || m.teamEntityName, m.escalao, m);
    const key = [clean(m.cipa), m.teamEntityId || ent.teamEntityId,
      seasonClean(m.season)].join("|");
    if (memberships.has(key)) return;
    addMembership(m.cipa, m.clubName || m.teamEntityName, m.escalao,
      { season: m.season, numero: m.numero, nome: m.nome, source: "anterior",
        clubId: m.clubId, clubName: m.clubName, teamEntityId: m.teamEntityId,
        variant: m.variant });
  });

  const clubRows = [...clubs.values()].sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const teamRows = [...teams.values()].sort((a, b) =>
    a.clubName.localeCompare(b.clubName, "pt") || a.escalao.localeCompare(b.escalao, "pt") ||
    a.variant.localeCompare(b.variant));
  clubRows.forEach(c => { c.teamIds = teamRows.filter(t => t.clubId === c.id).map(t => t.id); });
  const membershipRows = [...memberships.values()].sort((a, b) =>
    String(a.cipa).localeCompare(String(b.cipa)) ||
    a.teamEntityName.localeCompare(b.teamEntityName, "pt") || a.season.localeCompare(b.season));
  const counts = { ...sourceCounts(store), clubs: clubRows.length,
    teams: teamRows.length, memberships: membershipRows.length,
    athletes: Object.keys(store?.atletas || {}).length,
    migrationPreserved: true };
  const stamps = [...(store?.games || []).map(g => g?.updatedAt),
    ...(store?.treinos || []).map(t => t?.updatedAt)].filter(Boolean).sort();
  return { version: ORGANIZATION_VERSION, clubs: clubRows, teams: teamRows,
    memberships: membershipRows,
    fapTeams: [...fapTeams.values()].sort((a, b) =>
      a.teamEntityName.localeCompare(b.teamEntityName, "pt")),
    counts, migratedAt: prev?.migratedAt || stamps[stamps.length - 1] || null };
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
    row[prefix + "clubId"] = team.clubId;
    row[prefix + "clubName"] = team.clubName;
    row[prefix + "teamEntityId"] = team.id;
    row[prefix + "teamEntityName"] = team.name;
    return team;
  };
  (store.games || []).forEach(g => {
    annotate(g, g.teamName, g.escalao);
    const opp = byNameEscalao(g.oppName, g.escalao, g.oppTeamEntityId);
    if (opp) { g.oppClubId = opp.clubId; g.oppClubName = opp.clubName;
      g.oppTeamEntityId = opp.id; g.oppTeamEntityName = opp.name; }
  });
  (store.treinos || []).forEach(s => annotate(s, s.teamName, s.escalao));
  (store.recuperacao?.records || []).forEach(r => annotate(r, r.team, r.escalao));
  (store.playbook?.plays || []).forEach(p => annotate(p, p.team, p.escalao));
  (store.equipas || []).forEach(t => annotate(t, t.name, t.escalao));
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
  const merged = { version: ORGANIZATION_VERSION,
    clubs: [...(local?.clubs || []), ...(remote?.clubs || [])],
    teams: [...(local?.teams || []), ...(remote?.teams || [])],
    memberships: [...(local?.memberships || []), ...(remote?.memberships || [])],
    migratedAt: [local?.migratedAt, remote?.migratedAt].filter(Boolean).sort().pop() || null };
  return store ? deriveOrganization(store, merged) : normalizeOrganization(merged);
}

export function membershipsForAthlete(org, cipa) {
  return (org?.memberships || []).filter(m => String(m.cipa) === String(cipa));
}
export function teamsForClub(org, clubId) {
  return (org?.teams || []).filter(t => t.clubId === clubId);
}
export function gamesForTeam(store, teamEntityId) {
  return (store?.games || []).filter(g =>
    g?.teamEntityId === teamEntityId || g?.oppTeamEntityId === teamEntityId);
}

// Carga fisica e da pessoa: soma minutos de todas as equipas. Rendimento
// nao entra aqui nem se mistura entre equipas/escaloes.
export function physicalLoad(store, opts = {}) {
  const today = dateOnly(opts.today) || new Date().toISOString().slice(0, 10);
  const days = Math.max(1, Number(opts.days) || 14);
  const since = addDays(today, -(days - 1));
  const org = store?.organizacao?.teams ? store.organizacao : deriveOrganization(store || {});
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
  (store?.games || []).filter(g => g?.finished && !g.teste && !g.isTest &&
    dateOnly(g.date) >= since && dateOnly(g.date) <= today).forEach(g => {
    [["MinhaEquipa", g.teamEntityId, g.teamEntityName || g.teamName],
     ["Adversário", g.oppTeamEntityId, g.oppTeamEntityName || g.oppName]]
      .forEach(([side, teamId, teamName]) => {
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
    dateOnly(s?.date) <= today).forEach(s => (s.presencas || []).forEach(p => {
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

export function cloudGamePathParts(game, org) {
  const ent = teamEntityFor(game?.teamName, game?.escalao,
    { clubId: game?.clubId, clubName: game?.clubName,
      teamEntityId: game?.teamEntityId, teamEntityName: game?.teamEntityName });
  const team = (org?.teams || []).find(t => t.id === ent.teamEntityId);
  const leafName = clean(game?.name).replace(/\s+—\s+J\d+$/, "") ||
    (clean(game?.teamName) + " x " + clean(game?.oppName)).trim();
  const leaf = clean(game?.date) + " - " + (clean(game?.jornada) || "Jogo") + " - " + leafName;
  return [clean(game?.season), team?.clubName || ent.clubName,
    team?.name || ent.teamEntityName, clean(game?.competition), "Jogos", leaf];
}
export function cloudOpponentPathParts(game, org) {
  const ent = teamEntityFor(game?.oppName, game?.escalao,
    { clubId: game?.oppClubId, clubName: game?.oppClubName,
      teamEntityId: game?.oppTeamEntityId, teamEntityName: game?.oppTeamEntityName });
  const team = (org?.teams || []).find(t => t.id === ent.teamEntityId);
  return [clean(game?.season), team?.clubName || ent.clubName,
    team?.name || ent.teamEntityName, clean(game?.competition), "Jogos"];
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
  if (!(org.teams || []).length) warnings.push("organizacao: sem equipas derivadas");
  return { ok: !errors.length, errors, warnings,
    counts: { clubs: (org.clubs || []).length, teams: (org.teams || []).length,
      memberships: (org.memberships || []).length } };
}

export function canonicalOrganization(org) {
  const strip = row => {
    const out = { ...(row || {}) };
    delete out.sources;
    ["aliases", "seasons", "competitions", "teamIds"].forEach(k => {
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
  return { version: ORGANIZATION_VERSION, clubs, teams, memberships,
    fapTeams: (org?.fapTeams || []).map(strip),
    counts: { clubs: clubs.length, teams: teams.length,
      memberships: memberships.length,
      athletes: Number(org?.counts?.athletes) || 0 },
    migratedAt: null };
}

export const HandballOrganization = Object.freeze({ ORGANIZATION_VERSION,
  emptyOrganization, teamEntityFor, deriveOrganization, normalizeOrganization,
  applyOrganization, mergeOrganization, membershipsForAthlete, teamsForClub,
  gamesForTeam, physicalLoad, cloudGamePathParts, cloudOpponentPathParts,
  validateOrganization, canonicalOrganization, officialKeyForEscalao });
