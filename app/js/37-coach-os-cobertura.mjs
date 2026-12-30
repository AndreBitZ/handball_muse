// @ts-check
import { escHtml, semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.154.0";
import { normalizeEscalao, officialKeyForEscalao, escalaoBase, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.154.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.154.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.154.0";

export const COACH_OS_PREFS_VERSION = 1;
export const COACH_OS_ACCENTS = Object.freeze([
  { key: "azul", label: "Azul", color: "#1557a8" },
  { key: "violeta", label: "Violeta", color: "#6d28d9" },
  { key: "verde", label: "Verde", color: "#0f766e" },
  { key: "laranja", label: "Laranja", color: "#c2410c" }
]);
export const COACH_OS_SECTIONS = Object.freeze([
  { key: "semana", label: "Semana de treinos" },
  { key: "estado", label: "Estado da equipa" },
  { key: "carga", label: "Carga 14 dias" },
  { key: "prioridades", label: "Prioridades da adversária" },
  { key: "recuperacao", label: "Recuperação manual" }
]);
const ESCALOES = Object.freeze([
  { key: "senior", label: "Sénior Feminino", short: "Sénior" },
  { key: "sub18", label: "Sub18 Feminino", short: "Sub18" }
]);
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
const text = (v, max = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const stamp = v => /^\d{4}-\d{2}-\d{2}T/.test(String(v || "")) ? String(v) : "";
const dateOnly = v => {
  const s = text(v, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  return Number.isNaN(new Date(s + "T12:00:00").getTime()) ? "" : s;
};
const fixtureDate = v => {
  const t = String(v || "").trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
};
const iso = d => { const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10); };
const addDays = (dateIso, n) => { const d = new Date(dateIso + "T12:00:00");
  d.setDate(d.getDate() + n); return iso(d); };
const keyText = v => semAcentos(text(v)).toLowerCase();
const isTest = g => !!(g && (g.teste || g.isTest));
export function selectedCoachTeams(store, today) {
  const season = HandballGestao.gestaoSeasonFor(store || {}, today);
  const configured = HandballGestao.myTeamsForSeason(store?.gestao, season);
  const activeId = HandballGestao.activeTeamForSeason(store?.gestao, season, today)?.teamEntityId || "";
  const mapTeam = r => ({
    key: r.teamEntityId, label: normalizeEscalao(r.escalao),
    short: r.escalaoBase || escalaoBase(r.escalao), season,
    officialKey: officialKeyForEscalao(r.escalao),
    escalaoBase: r.escalaoBase || escalaoBase(r.escalao),
    genero: r.genero || "", generoLabel: generoLabel(r.genero, r.escalao),
    clubId: r.clubId || "", clubName: r.clubName || "",
    teamEntityId: r.teamEntityId, teamEntityName: r.teamEntityName || r.teamName,
    teamName: r.teamName || r.clubName || "", countryId: r.countryId || "",
    countryName: r.countryName || "", role: r.role || "", primary: !!r.primary,
    startDate: r.startDate || "", endDate: r.endDate || "" });
  const configuredTeams = configured.map(mapTeam);
  const teams = configuredTeams.filter(t => t.teamEntityId === activeId);
  return { season, teams, configuredTeams, activeTeam: teams[0] || null };
}
const prefsHasContent = e => !!(e && (e.objetivo || e.meta || e.referencia ||
  e.habitos?.length || e.jogoDestaqueId || e.updatedAt));
export function coachPrefsForTeam(prefs, esc) {
  const p = normalizeCoachOsPrefs(prefs);
  const direct = p.escaloes[esc?.key];
  if (prefsHasContent(direct)) return direct;
  const legacyKey = esc?.officialKey || (esc?.label === "Sénior Feminino" ? "senior" :
    esc?.label === "Sub18 Feminino" ? "sub18" : "");
  const legacy = legacyKey ? p.escaloes[legacyKey] : null;
  if (legacy && prefsHasContent(legacy) &&
      (!legacy.teamEntityId || legacy.teamEntityId === esc.teamEntityId)) return legacy;
  return direct || normalizeEscalaoPrefs(null);
}

function emptyEscalaoPrefs() {
  return { objetivo: "", objetivoData: "", meta: "", referencia: "",
    habitos: [], jogoDestaqueId: "", habitChecks: {}, updatedAt: "" };
}
export function emptyCoachOsPrefs() {
  return { version: COACH_OS_PREFS_VERSION, accent: "azul",
    sections: COACH_OS_SECTIONS.map(s => s.key), updatedAt: "",
    escaloes: { senior: emptyEscalaoPrefs(), sub18: emptyEscalaoPrefs() } };
}
function normalizeHabitChecks(input) {
  const out = {};
  Object.entries(isObj(input) ? input : {}).forEach(([date, habits]) => {
    const day = dateOnly(date);
    if (!day || !isObj(habits)) return;
    const row = {};
    Object.entries(habits).forEach(([habit, value]) => {
      const name = text(habit, 80);
      if (!name) return;
      const entry = isObj(value) ? value : { done: !!value, updatedAt: "" };
      row[name] = { done: entry.done === true, updatedAt: stamp(entry.updatedAt) };
    });
    if (Object.keys(row).length) out[day] = row;
  });
  return out;
}
function normalizeEscalaoPrefs(input) {
  const src = isObj(input) ? input : {};
  const seen = new Set(), habitos = [];
  (Array.isArray(src.habitos) ? src.habitos : []).forEach(raw => {
    const habit = text(raw, 80), key = keyText(habit);
    if (habit && !seen.has(key) && habitos.length < 6) {
      seen.add(key); habitos.push(habit);
    }
  });
  return { clubId: text(src.clubId, 120), clubName: text(src.clubName, 120),
    teamEntityId: text(src.teamEntityId, 160), teamEntityName: text(src.teamEntityName, 160),
    objetivo: text(src.objetivo, 160),
    objetivoData: dateOnly(src.objetivoData), meta: text(src.meta, 120),
    referencia: text(src.referencia, 120), habitos,
    jogoDestaqueId: text(src.jogoDestaqueId, 100),
    habitChecks: normalizeHabitChecks(src.habitChecks),
    updatedAt: stamp(src.updatedAt) };
}
export function normalizeCoachOsPrefs(input) {
  const src = isObj(input) ? input : {};
  const accent = COACH_OS_ACCENTS.some(a => a.key === src.accent)
    ? src.accent : "azul";
  const wanted = Array.isArray(src.sections) ? src.sections : null;
  const sections = wanted
    ? COACH_OS_SECTIONS.map(s => s.key).filter(k => wanted.includes(k))
    : COACH_OS_SECTIONS.map(s => s.key);
  const raw = isObj(src.escaloes) ? src.escaloes : {};
  const escaloes = { senior: normalizeEscalaoPrefs(raw.senior),
    sub18: normalizeEscalaoPrefs(raw.sub18) };
  Object.entries(raw).forEach(([k, v]) => {
    const key = text(k, 200);
    if (key && !(key in escaloes)) escaloes[key] = normalizeEscalaoPrefs(v); });
  return { version: COACH_OS_PREFS_VERSION, accent, sections,
    organizacao: isObj(src.organizacao) ? clone(src.organizacao) : null,
    updatedAt: stamp(src.updatedAt), escaloes };
}
function mergeHabitChecks(a, b) {
  const out = clone(normalizeHabitChecks(a));
  Object.entries(normalizeHabitChecks(b)).forEach(([date, habits]) => {
    out[date] = out[date] || {};
    Object.entries(habits).forEach(([habit, entry]) => {
      const prev = out[date][habit];
      if (!prev || entry.updatedAt >= prev.updatedAt) out[date][habit] = entry;
    });
  });
  return out;
}
export function mergeCoachOsPrefs(local, remote) {
  const a = normalizeCoachOsPrefs(local), b = normalizeCoachOsPrefs(remote);
  const globalWinner = b.updatedAt > a.updatedAt ? b : a;
  const escaloes = {};
  [...new Set([...Object.keys(a.escaloes), ...Object.keys(b.escaloes)])]
  .forEach(key => {
    const av = a.escaloes[key] || normalizeEscalaoPrefs(null);
    const bv = b.escaloes[key] || normalizeEscalaoPrefs(null);
    const winner = bv.updatedAt > av.updatedAt ? bv : av;
    escaloes[key] = { ...clone(winner),
      habitChecks: mergeHabitChecks(av.habitChecks, bv.habitChecks) };
  });
  return normalizeCoachOsPrefs({ version: COACH_OS_PREFS_VERSION,
    accent: globalWinner.accent, sections: globalWinner.sections,
    organizacao: globalWinner.organizacao || a.organizacao || b.organizacao,
    updatedAt: globalWinner.updatedAt, escaloes });
}
export function updateCoachOsPrefs(current, patch, now) {
  const at = stamp(now) || new Date().toISOString();
  const base = normalizeCoachOsPrefs(current);
  const next = normalizeCoachOsPrefs({ ...base, ...(isObj(patch) ? patch : {}),
    escaloes: { ...base.escaloes,
      ...(isObj(patch?.escaloes) ? patch.escaloes : {}) } });
  next.updatedAt = at;
  Object.keys(next.escaloes).forEach(key => {
    const stripIdentity = row => ({ ...row, updatedAt: "", clubId: "",
      clubName: "", teamEntityId: "", teamEntityName: "" });
    const beforeRow = base.escaloes[key] || normalizeEscalaoPrefs(null);
    const before = JSON.stringify(stripIdentity(beforeRow));
    const after = JSON.stringify(stripIdentity(next.escaloes[key]));
    next.escaloes[key].updatedAt = before === after ? beforeRow.updatedAt : at;
  });
  return next;
}
export function toggleCoachHabit(current, escalaoKey, habit, date, done, now) {
  const at = stamp(now) || new Date().toISOString();
  const prefs = normalizeCoachOsPrefs(current);
  if (!prefs.escaloes[escalaoKey] && text(escalaoKey, 200))
    prefs.escaloes[escalaoKey] = normalizeEscalaoPrefs(null);
  const esc = prefs.escaloes[escalaoKey];
  const name = text(habit, 80), day = dateOnly(date);
  if (!esc || !name || !day) throw new Error("Hábito Coach OS inválido.");
  esc.habitChecks[day] = esc.habitChecks[day] || {};
  esc.habitChecks[day][name] = { done: done === true, updatedAt: at };
  esc.updatedAt = at; prefs.updatedAt = at;
  return normalizeCoachOsPrefs(prefs);
}
export function coachOsInterviewState(prefs, teams) {
  const p = normalizeCoachOsPrefs(prefs);
  const per = {};
  const list = Array.isArray(teams) ? teams : ESCALOES;
  list.forEach(esc => {
    const e = Array.isArray(teams) ? coachPrefsForTeam(p, esc) :
      p.escaloes[esc.key] || normalizeEscalaoPrefs(null);
    const fields = { objetivo: !!e.objetivo, objetivoData: !!e.objetivoData,
      meta: !!e.meta, referencia: !!e.referencia, habitos: e.habitos.length > 0,
      jogoDestaque: !!e.jogoDestaqueId };
    per[esc.key] = { fields,
      filled: Object.values(fields).filter(Boolean).length,
      total: Object.keys(fields).length };
  });
  return { per,
    filled: Object.values(per).reduce((n, x) => n + x.filled, 0),
    total: Object.values(per).reduce((n, x) => n + x.total, 0) };
}

function clipRows(store) {
  const rows = [];
  Object.entries(isObj(store?.posjogo?.games) ? store.posjogo.games : {})
    .forEach(([gameId, meta]) => {
      const clips = Array.isArray(meta?.clips) ? meta.clips
        : Object.values(isObj(meta?.clips) ? meta.clips : {});
      clips.forEach(clip => rows.push({ gameId, clip }));
    });
  return rows;
}
function teamIdentityFor(store, esc) {
  if (esc.teamEntityId) return { clubId: esc.clubId || "",
    clubName: esc.clubName || "", teamEntityId: esc.teamEntityId,
    teamEntityName: esc.teamEntityName || esc.teamName || "" };
  const prefs = normalizeCoachOsPrefs(store?.coachOs).escaloes[esc.key] || {};
  const orgTeam = (store?.organizacao?.teams || []).find(t =>
    t.id === prefs.teamEntityId) || (store?.organizacao?.teams || []).find(t =>
      normalizeEscalao(t.escalao) === esc.label &&
      HandballOrganization.teamEntityFor(store?.minhaEquipa, esc.label).clubKey === t.clubKey);
  if (orgTeam) return { clubId: orgTeam.clubId, clubName: orgTeam.clubName,
    teamEntityId: orgTeam.id, teamEntityName: orgTeam.name };
  if (prefs.teamEntityName) return { clubId: prefs.clubId,
    clubName: prefs.clubName, teamEntityId: prefs.teamEntityId,
    teamEntityName: prefs.teamEntityName };
  const ent = HandballOrganization.teamEntityFor(store?.minhaEquipa, esc.label);
  return { clubId: ent.clubId, clubName: ent.clubName,
    teamEntityId: ent.teamEntityId, teamEntityName: ent.teamEntityName };
}
const rowForTeam = (esc, row, nameField = "teamName") => {
  if (!esc.teamEntityId) return normalizeEscalao(row?.escalao, row?.escalao) === esc.label;
  if (normalizeEscalao(row?.escalao, row?.escalao) !== esc.label) return false;
  if (esc.season && row?.season && row.season !== esc.season) return false;
  if (row?.teamEntityId) return row.teamEntityId === esc.teamEntityId;
  const names = [esc.teamName, esc.clubName, esc.teamEntityName].filter(Boolean)
    .map(keyText);
  return names.includes(keyText(row?.[nameField] || row?.team || ""));
};
function escalaoCoverage(store, esc, today) {
  const games = (store?.games || []).filter(g => rowForTeam(esc, g));
  const real = games.filter(g => !isTest(g));
  const finished = real.filter(g => g.finished);
  const events = games.reduce((n, g) => n + (g.events || []).length, 0);
  const realEvents = real.reduce((n, g) => n + (g.events || []).length, 0);
  const seasons = [...new Set(games.map(g => text(g.season, 20)).filter(Boolean))].sort();
  const teams = [...new Set(games.flatMap(g => [g.teamName, g.oppName])
    .map(v => text(v, 80)).filter(Boolean))].sort();
  const athleteKeys = new Set();
  Object.entries(store?.atletas || {}).forEach(([cipa, athlete]) => {
    if ((athlete?.inscricoes || []).some(i =>
      normalizeEscalao(i.escalao, i.escalao) === esc.label &&
      (!esc.season || !i.season && !i.epoca || (i.season || i.epoca) === esc.season) &&
      (!esc.teamEntityId || i.teamEntityId === esc.teamEntityId ||
        (!i.teamEntityId && [esc.teamName, esc.clubName].filter(Boolean)
          .map(keyText).includes(keyText(i.equipa)))))) athleteKeys.add(cipa);
  });
  games.forEach(g => Object.values(g.rosters || {}).forEach(roster =>
    (roster || []).forEach(pl => { if (pl[2]) athleteKeys.add(String(pl[2])); })));
  const trainings = (store?.treinos || []).filter(s => rowForTeam(esc, s));
  const recovery = (store?.recuperacao?.records || []).filter(r =>
    rowForTeam(esc, r, "team"));
  const recoveryRecent = recovery.filter(r =>
    fixtureDate(r.date) >= addDays(today, -6) && fixtureDate(r.date) <= today);
  const gameIds = new Set(games.map(g => String(g.id)));
  const clips = clipRows(store).filter(r => gameIds.has(String(r.gameId)));
  const clipState = state => clips.filter(r =>
    String(r.clip?.state || r.clip?.estado || "proposto") === state).length;
  const videoGames = Object.entries(isObj(store?.posjogo?.games)
    ? store.posjogo.games : {}).filter(([gameId, meta]) =>
      gameIds.has(String(gameId)) && (meta?.videoUrl || meta?.youtubeUrl)).length;
  const playbook = (store?.playbook?.plays || []).filter(play =>
    rowForTeam(esc, play));
  const block = store?.fap?.escaloes?.[esc.officialKey || esc.key] || {};
  const allCalendar = Array.isArray(block.calendario) ? block.calendario : [];
  const names = [esc.teamName, esc.clubName, esc.teamEntityName].filter(Boolean).map(keyText);
  const calendar = esc.teamEntityId ? allCalendar.filter(row =>
    (!esc.season || !(row.epoca || row.season || block.epoca || block.season) ||
      (row.epoca || row.season || block.epoca || block.season) === esc.season) &&
    (names.includes(keyText(row.casa)) || names.includes(keyText(row.fora)) ||
      [row.casa, row.fora].some(n => names.some(x =>
        keyText(n).includes(x) || x.includes(keyText(n)))))) : allCalendar;
  const future = calendar.filter(row => fixtureDate(row.data || row.date) >= today &&
    !(row.golosCasa != null && row.golosFora != null));
  return { ...esc, ...teamIdentityFor(store, esc), seasons, teams, games: games.length, realGames: real.length,
    testGames: games.length - real.length, finished: finished.length,
    unfinished: real.length - finished.length, events, realEvents,
    athletes: athleteKeys.size, trainings: trainings.length,
    recovery: recovery.length, recoveryRecent: recoveryRecent.length,
    videoGames, clips: clips.length, clipsConfirmed: clipState("confirmado"),
    clipsReview: clips.length - clipState("confirmado") - clipState("rejeitado"),
    clipsRejected: clipState("rejeitado"), playbook: playbook.length,
    fapTeams: (block.equipas || []).length,
    fapAthletes: (block.equipas || []).reduce((n, t) => n + (t.plantel || []).length, 0),
    fapCalendar: calendar.length, fapFuture: future.length,
    fapBulletins: esc.teamEntityId ? (block.jogos || []).filter(row =>
      names.includes(keyText(row.casa)) || names.includes(keyText(row.fora))).length
      : (block.jogos || []).length,
    nextCalendarDate: future.map(r => fixtureDate(r.data || r.date))
      .filter(Boolean).sort()[0] || "" };
}
export function coachCoverage(store, connections = {}, now = new Date()) {
  const today = iso(now);
  const selected = selectedCoachTeams(store || {}, today);
  const escaloes = selected.teams.map(esc => escalaoCoverage(store, esc, today));
  const games = store?.games || [];
  const clips = clipRows(store);
  const clipState = state => clips.filter(r =>
    String(r.clip?.state || r.clip?.estado || "proposto") === state).length;
  const sum0 = key => escaloes.reduce((n, e) => n + e[key], 0);
  const totals = {
    games: sum0("games"), realGames: sum0("realGames"),
    testGames: sum0("testGames"), finished: sum0("finished"),
    events: sum0("events"), athletes: sum0("athletes"),
    trainings: sum0("trainings"), recovery: sum0("recovery"),
    clips: sum0("clips"), clipsConfirmed: sum0("clipsConfirmed"),
    clipsRejected: sum0("clipsRejected"), playbook: sum0("playbook"),
    fapCalendar: sum0("fapCalendar"), fapFuture: sum0("fapFuture")
  };
  totals.clipsReview = totals.clips - totals.clipsConfirmed - totals.clipsRejected;
  const baseTotals = { games: games.length,
    events: games.reduce((n, g) => n + (g.events || []).length, 0),
    recovery: (store?.recuperacao?.records || []).length,
    realGames: games.filter(g => !isTest(g)).length,
    testGames: games.filter(isTest).length, clips: clips.length,
    clipsConfirmed: clipState("confirmado"),
    clipsRejected: clipState("rejeitado") };
  baseTotals.clipsReview = baseTotals.clips - baseTotals.clipsConfirmed -
    baseTotals.clipsRejected;
  const otherGames = games.filter(g => !selected.teams.some(esc =>
    rowForTeam(esc, g))).length;
  const otherEvents = games.filter(g => !selected.teams.some(esc =>
    rowForTeam(esc, g)))
    .reduce((n, g) => n + (g.events || []).length, 0);
  const otherRecovery = (store?.recuperacao?.records || []).filter(r =>
    !selected.teams.some(esc => rowForTeam(esc, r, "team"))).length;
  const sum = key => escaloes.reduce((n, e) => n + e[key], 0);
  const checks = [
    { label: "jogos equipa activa+preservados = base",
      ok: sum("games") + otherGames === baseTotals.games,
      detail: `${sum("games")}+${otherGames} = ${baseTotals.games}` },
    { label: "eventos equipa activa+preservados = base",
      ok: sum("events") + otherEvents === baseTotals.events,
      detail: `${sum("events")}+${otherEvents} = ${baseTotals.events}` },
    { label: "reais+TESTE = jogos da equipa activa",
      ok: totals.realGames + totals.testGames === totals.games,
      detail: `${totals.realGames}+${totals.testGames} = ${totals.games}` },
    { label: "cortes confirmados+por rever+rejeitados = cortes da equipa activa",
      ok: totals.clipsConfirmed + totals.clipsReview + totals.clipsRejected === totals.clips,
      detail: `${totals.clipsConfirmed}+${totals.clipsReview}+${totals.clipsRejected} = ${totals.clips}` },
    { label: "recuperação equipa activa+preservados = base",
      ok: sum("recovery") + otherRecovery === baseTotals.recovery,
      detail: `${sum("recovery")}+${otherRecovery} = ${baseTotals.recovery}` },
    { label: "calendário FAP equipa activa = total Coach OS",
      ok: sum("fapCalendar") === totals.fapCalendar,
      detail: `${escaloes.map(e => e.fapCalendar).join("+") || "0"} = ${totals.fapCalendar}` }
  ];
  const interview = coachOsInterviewState(store?.coachOs, selected.teams);
  const missing = [];
  if (!selected.teams.length) missing.push(
    `Sem equipa a trabalhar para ${selected.season}: configura em Gestão · As minhas equipas. Sugestões não são assumidas.`);
  if (!connections.driveConfigured) missing.push("Drive por configurar neste aparelho.");
  if (connections.driveConfigured && !connections.folderChosen)
    missing.push("Pasta Drive por escolher/confirmar.");
  if (!connections.lastSync) missing.push("Sincronização Drive ainda não confirmada neste aparelho.");
  if (connections.pending) missing.push("Alterações locais por enviar para a Drive.");
  if (connections.lastSyncError) missing.push("Última sincronização parou: " + connections.lastSyncError);
  escaloes.forEach(e => {
    if (!e.fapCalendar) missing.push(`${e.teamEntityName || e.short}: calendário FAP em falta na base.`);
    else if (!e.fapFuture) missing.push(`${e.teamEntityName || e.short}: sem jogos futuros no calendário FAP guardado.`);
    if (!e.finished) missing.push(`${e.teamEntityName || e.short}: sem jogo terminado registado.`);
    if (!e.trainings) missing.push(`${e.teamEntityName || e.short}: sem treinos registados.`);
    if (!e.recoveryRecent) missing.push(`${e.teamEntityName || e.short}: sem recuperação registada nos últimos 7 dias.`);
    if (!e.videoGames) missing.push(`${e.teamEntityName || e.short}: sem vídeo ligado a jogo.`);
    if (e.clipsReview > 0) missing.push(`${e.teamEntityName || e.short}: ${e.clipsReview} corte(s) por rever.`);
    if (!e.playbook) missing.push(`${e.teamEntityName || e.short}: Playbook vazio.`);
  });
  if (interview.filled < interview.total)
    missing.push(`Entrevista Coach OS incompleta: ${interview.filled}/${interview.total} campos.`);
  checks.filter(c => !c.ok).forEach(c =>
    missing.push("Total não confere: " + c.label + " (" + c.detail + ")."));
  return { today, season: selected.season, selectedTeams: selected.teams, configuredTeams: selected.configuredTeams, activeTeam: selected.activeTeam, escaloes, totals, checks, missing, interview,
    connections: { ...connections } };
}
const fmtDay = d => d ? new Date(d + "T12:00:00")
  .toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" }) : "—";
function connectionRows(report) {
  const c = report.connections, t = report.totals;
  const row = (name, state, detail) => `<div class="coverageRow">
    <span class="coverageDot ${state}"></span><span><b>${escHtml(name)}</b>
    <em>${escHtml(detail)}</em></span></div>`;
  return [
    row("Drive", c.lastSync && !c.pending ? "ok" : c.driveConfigured ? "warn" : "missing",
      c.driveConfigured
        ? `${c.folderChosen ? "pasta escolhida" : "pasta por escolher"} · última sincronização ${c.lastSync || "não confirmada"}${c.pending ? " · alterações por enviar" : ""}${c.revision ? " · revisão vista " + c.revision : ""}`
        : "por configurar neste aparelho; dados locais continuam visíveis"),
    row("FAP", t.fapCalendar ? "ok" : "missing",
      `${t.fapCalendar} jogo(s) da equipa activa · ${t.fapFuture} futuro(s)`),
    row("Calendário", t.fapFuture ? "ok" : "warn",
      report.escaloes.map(e => `${e.teamEntityName || e.short}: ${e.fapFuture} futuro(s)` +
        (e.nextCalendarDate ? ", próximo " + fmtDay(e.nextCalendarDate) : "")).join(" · ")),
    row("Vídeo", t.clips ? "ok" : "warn",
      `${report.escaloes.reduce((n, e) => n + e.videoGames, 0)} jogo(s) com vídeo ligado · ${t.clips} corte(s), ${t.clipsConfirmed} confirmado(s), ${t.clipsReview} por rever`)
  ].join("");
}
function coverageEscalaoHtml(e) {
  return `<article class="hm-card coverageCard coverage-${e.key}">
    <header><b>${escHtml(e.teamEntityName || e.label)}</b><span>${escHtml(e.countryName || "")} · ${escHtml(e.clubName || "")} · ${escHtml(e.escalaoBase || e.short)} · ${escHtml(e.generoLabel || "")} · ${escHtml(e.season || "")}</span></header>
    <div class="coverageNums">
      <span><b>${e.finished}</b> terminados</span><span><b>${e.unfinished}</b> por terminar</span>
      <span><b>${e.realEvents}</b> eventos reais</span><span><b>${e.athletes}</b> atletas</span>
      <span><b>${e.teams.length}</b> equipas</span><span><b>${e.trainings}</b> treinos</span>
      <span><b>${e.recoveryRecent}</b> recuperação 7d</span><span><b>${e.clipsConfirmed}/${e.clips}</b> cortes conf.</span>
      <span><b>${e.playbook}</b> jogadas Playbook</span><span><b>${e.fapFuture}</b> FAP futuros</span>
    </div>
    <small>FAP guardado: ${e.fapTeams} equipa(s), ${e.fapAthletes} atleta(s), ${e.fapCalendar} calendário, ${e.fapBulletins} boletim(ns)/jogo(s). TESTE fora dos terminados/eventos reais: ${e.testGames}.</small>
  </article>`;
}
function interviewEscalaoHtml(store, esc, prefs, today) {
  const e = coachPrefsForTeam(prefs, esc);
  const games = (store?.games || []).filter(g => g.finished && !isTest(g) &&
    rowForTeam(esc, g))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 30);
  const id = "coach-interview-" + String(esc.key).replace(/[^a-zA-Z0-9_-]/g, "-");
  return `<fieldset class="hm-card interviewCard" data-coach-interview-team="${escHtml(esc.key)}">
    <legend>${escHtml(teamIdentityFor(store, esc).teamEntityName || esc.label)} · ${escHtml(esc.escalaoBase || esc.short)} · ${escHtml(esc.generoLabel || "")} · ${escHtml(esc.season || "")}</legend>
    <label>Objectivo da época<input id="${id}-objetivo" maxlength="160"
      placeholder="Ex.: subir de divisão / formar base" value="${escHtml(e.objetivo)}"></label>
    <label>Data do objectivo<input id="${id}-data" type="date" value="${escHtml(e.objetivoData)}"></label>
    <label>Meta<input id="${id}-meta" maxlength="120"
      placeholder="Ex.: 1.º lugar / média 28 golos" value="${escHtml(e.meta)}"></label>
    <label>Referência actual<input id="${id}-referencia" maxlength="120"
      placeholder="Ex.: época passada / melhor marca" value="${escHtml(e.referencia)}"></label>
    <label>Hábitos da equipa (máx. 6, um por linha)<textarea id="${id}-habitos" rows="4"
      placeholder="Sono&#10;Mobilidade&#10;Rever vídeo">${escHtml(e.habitos.join("\n"))}</textarea></label>
    <label>Jogo em destaque<select id="${id}-destaque">
      <option value="">Sem destaque</option>
      ${games.map(g => `<option value="${escHtml(g.id)}"${e.jogoDestaqueId === String(g.id) ? " selected" : ""}>${escHtml(g.date || "")} · ${escHtml(g.teamName || "")} x ${escHtml(g.oppName || "")}</option>`).join("")}
    </select></label>
    ${e.habitos.length ? `<div class="habitToday"><b>Hábitos de hoje · ${escHtml(fmtDay(today))}</b>
      ${e.habitos.map(habit => `<label><input type="checkbox" data-coach-habit="${escHtml(esc.key)}"
        data-coach-habit-name="${escHtml(habit)}"
        ${e.habitChecks[today]?.[habit]?.done ? "checked" : ""}> ${escHtml(habit)}</label>`).join("")}</div>`
      : `<small>Sem hábitos definidos nesta equipa.</small>`}
  </fieldset>`;
}
export function coachCoverageHtml(store, connections = {}, now = new Date()) {
  const report = coachCoverage(store, connections, now);
  const prefs = normalizeCoachOsPrefs(store?.coachOs);
  const accent = COACH_OS_ACCENTS.find(a => a.key === prefs.accent);
  return `<section id="coach-cobertura" class="hm-card hm-card-pad coachCoverage" aria-label="Cobertura e entrevista Coach OS"
      style="--coach-accent:${accent.color}">
    <div class="coverageHead"><div><p class="sectionLead">Coach OS · Cobertura e entrevista</p>
      <p class="sectionQuestion">Ligações, cobertura e faltas antes de decidir.</p></div>
      <span>${report.totals.games} jogo(s) · ${report.totals.events} evento(s) · entrevista ${report.interview.filled}/${report.interview.total}</span></div>
    <div class="coverageConnections">${connectionRows(report)}</div>
    <div class="coverageCols">${report.escaloes.map(coverageEscalaoHtml).join("")}</div>
    <div class="coverageChecks"><h4>Validação de totais</h4>
      ${report.checks.map(c => `<span class="${c.ok ? "checkOk" : "checkBad"}">${c.ok ? "✓" : "⚠"} ${escHtml(c.label)} <em>${escHtml(c.detail)}</em></span>`).join("")}
    </div>
    ${report.missing.length ? `<div class="coverageMissing"><h4>Faltas visíveis</h4>
      <ul>${report.missing.map(m => `<li>${escHtml(m)}</li>`).join("")}</ul></div>`
      : `<p class="coverageComplete">Sem faltas de cobertura detectadas com os dados guardados.</p>`}
    <details id="coach-entrevista" class="interviewBox" ${report.interview.filled < report.interview.total ? "open" : ""}>
      <summary>Entrevista Coach OS · só o que os dados não sabem</summary>
      <p>Objectivo, meta, referência, hábitos, jogo em destaque, cor e secções. “Saltar” é válido: campo vazio fica vazio, nada é inventado.</p>
      <div class="interviewGlobal">
        <label>Cor de destaque<select id="coach-interview-accent">
          ${COACH_OS_ACCENTS.map(a => `<option value="${a.key}"${prefs.accent === a.key ? " selected" : ""}>${escHtml(a.label)}</option>`).join("")}
        </select></label>
        <fieldset><legend>Secções no Coach OS</legend>
          ${COACH_OS_SECTIONS.map(s => `<label><input type="checkbox"
            data-coach-section="${s.key}" ${prefs.sections.includes(s.key) ? "checked" : ""}>
            ${escHtml(s.label)}</label>`).join("")}
        </fieldset>
      </div>
      <div class="interviewCols">${report.selectedTeams.length ?
        report.selectedTeams.map(esc =>
        interviewEscalaoHtml(store, esc, prefs, report.today)).join("") :
        `<p class="emptyState">Sem equipa a trabalhar para ${escHtml(report.season)}. Configura em Gestão · As minhas equipas; nada é assumido.</p>`}</div>
      <button type="button" class="hm-btn hm-btn-primary" data-coach-interview-save>
        Guardar entrevista Coach OS</button>
      <small>Guardado na base e sincronizado em fragmento próprio. Sem fonte de saúde externa; recuperação continua manual.</small>
    </details>
  </section>`;
}
export const HandballCoachCoverage = Object.freeze({
  COACH_OS_PREFS_VERSION, COACH_OS_ACCENTS, COACH_OS_SECTIONS,
  emptyCoachOsPrefs, normalizeCoachOsPrefs, mergeCoachOsPrefs,
  updateCoachOsPrefs, toggleCoachHabit, coachOsInterviewState,
  selectedCoachTeams, coachPrefsForTeam, coachCoverage, coachCoverageHtml
});
