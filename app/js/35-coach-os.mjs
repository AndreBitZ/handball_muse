// @ts-check
// Coach OS: um ecra no Hoje por equipa do clube; escalao e atributo e
// rendimento senior/Sub18 nunca se mistura. Carga fisica total e da pessoa.
// Le apenas dados registados e recuperacao manual declarada. Sem score,
// sem carga muscular inventada nem diagnostico: limiares sempre visiveis.
import { escHtml, semAcentos, xgOf, isAnnulledEvent } from "./01a-nucleo-estatistico.mjs?v=v8.136.0";
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.136.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.136.0";
import { opponentTendencies } from "./34-playbook-tendencias.mjs?v=v8.136.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.136.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.136.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.136.0";
import { gestaoWeekSummary, gestaoAlerts, GESTAO_TYPES,
  HandballGestao } from "./39-gestao.mjs?v=v8.136.0";

export const COACH_OS_ESCALOES = Object.freeze([
  { key: "senior", label: "Sénior Feminino", short: "Sénior" },
  { key: "sub18", label: "Sub18 Feminino", short: "Sub18" }
]);
export const COACH_OS_LIMITS = Object.freeze({
  gameMinutes14: 150, totalMinutes14: 420, rpeLoad14: 3000, lastRpe: 9
});
const iso = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10); };
const addDays = (dateIso, n) => { const d = new Date(dateIso + "T12:00:00");
  d.setDate(d.getDate() + n); return iso(d); };
const fixtureDate = v => { const t = String(v || "").trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; };
const same = (a, b) => !!(a && b && HandballIdentity.sameTeamIdentity(a, b));
const f2 = v => v == null || !Number.isFinite(v) ? "—" : v.toFixed(2).replace(".", ",");
const pct = (n, d) => d ? Math.round(100 * n / d) + "%" : "—";

// --- Gestão: registo exacto, carga prevista e faltas repetidas ---
// Helpers do domínio (39) são usados quando existirem; sem eles, o
// fallback local lê as mesmas ocorrências/registos normalizados.
// Nunca inventa: denominadores sempre visíveis, sénior/Sub18 separados.
const gestaoHelper = (...fns) =>
  fns.find(f => typeof f === "function") || null;
const ALERT_TAB_BY_KIND = { "nao-respondidas": "agenda", faltas: "agenda",
  retorno: "disponibilidade", limitacao: "disponibilidade",
  disponibilidade: "disponibilidade", operacao: "operacao",
  teste: "desenvolvimento", desenvolvimento: "desenvolvimento",
  sessao: "sessoes", carga: "sessoes", semana: "semana" };
const ALERT_COLLECTION_BY_TAB = { disponibilidade: "availability",
  operacao: "operation", desenvolvimento: "development",
  sessoes: "sessions", biblioteca: "library", quadro: "boards",
  comunicacao: "communications", arquivo: "audit" };
function coachAlertExactTarget(store, alert, today) {
  // 1) O domínio já pode entregar o alvo exacto no alerta.
  const tab = alert.tab || alert.refTab || ALERT_TAB_BY_KIND[alert.kind] ||
    alert.ref || "semana";
  let record = typeof alert.record === "string" ? alert.record : "";
  if (!record && alert.record && typeof alert.record === "object")
    record = (alert.record.collection || ALERT_COLLECTION_BY_TAB[tab] || "") +
      ":" + (alert.record.id || "");
  if (!record && alert.kind === "conflito" && (alert.refId || alert.id))
    record = "conflicts:" + (alert.refId || alert.id);
  if (!record && !alert.occurrenceId &&
      (alert.recordId || alert.refId) &&
      (alert.collection || ALERT_COLLECTION_BY_TAB[tab]) &&
      !["nao-respondidas", "faltas", "faltas-repetidas"].includes(alert.kind))
    record = (alert.collection || ALERT_COLLECTION_BY_TAB[tab]) + ":" +
      (alert.recordId || alert.refId);
  let occurrence = alert.occurrenceId || alert.occurrence || "";
  if (record && !record.includes(":") &&
      (alert.collection || ALERT_COLLECTION_BY_TAB[tab]))
    record = (alert.collection || ALERT_COLLECTION_BY_TAB[tab]) + ":" + record;
  if (record.endsWith(":") ) record = "";
  if (record || occurrence) return { tab, record, occurrence };
  // 2) Fallback: derivar do registo/ocorrência que originou o alerta.
  const book = HandballGestao.normalizeGestao(store?.gestao);
  const collection = alert.collection || ALERT_COLLECTION_BY_TAB[tab];
  if (collection && Array.isArray(book[collection])) {
    const detail = String(alert.detail || "");
    const rows = book[collection].filter(r =>
      normalizeEscalao(r.escalao, r.escalao) === alert.escalao && !r.archived);
    const hit = rows.find(r => detail.startsWith((r.nome || "") + " ·") ||
        (r.title && detail.startsWith(r.title + " ·")) ||
        (r.nome && detail.includes(r.nome)) ||
        (r.title && detail.includes(r.title))) ||
      rows.find(r => r.status !== "fechado" && r.status !== "devolvido") || rows[0];
    if (hit) return { tab, record: collection + ":" + hit.id, occurrence: "" };
  }
  // Alertas de semana: ocorrência exacta (não respondidas / falta recente).
  const from = HandballGestao.gestaoAddDays(today, -13);
  const to = HandballGestao.gestaoAddDays(today, 7);
  const occ = HandballGestao.gestaoOccurrences(store, from, to, { includeFap: true })
    .filter(o => normalizeEscalao(o.escalao, o.escalao) === alert.escalao &&
      o.status !== "cancelado");
  const hit = alert.kind === "faltas"
    ? [...occ].reverse().find(o => (o.counts?.presenca?.ausente || 0) > 0)
    : occ.find(o => o.date >= today &&
        (o.counts?.intencao?.["nao-respondeu"] || 0) > 0) ||
      occ.find(o => (o.counts?.intencao?.["nao-respondeu"] || 0) > 0);
  return { tab: hit ? "agenda" : tab, record: "",
    occurrence: hit ? hit.occurrenceId : "" };
}
function coachPlannedLoad(store, label, today) {
  const helper = gestaoHelper(HandballGestao.gestaoPlannedLoad);
  if (helper) {
    try {
      const monday = HandballGestao.gestaoWeekMonday(today);
      const out = helper(store, label, monday,
        HandballGestao.gestaoAddDays(monday, 6));
      if (out && typeof out === "object") return {
        minutes: Math.round(Number(out.plannedDurationMin ?? out.minutes ??
          out.minutos ?? out.durationMin) || 0),
        load: Math.round(Number(out.plannedLoad ?? out.load ?? out.carga ??
          out.rpeLoad) || 0),
        sessions: Number(out.sessions ?? out.sessoes) || 0,
        events: Number(out.events ?? out.eventos) || 0,
        source: "dominio" };
    } catch { /* fallback abaixo */ }
  }
  const monday = HandballGestao.gestaoWeekMonday(today);
  const sunday = HandballGestao.gestaoAddDays(monday, 6);
  const book = HandballGestao.normalizeGestao(store?.gestao);
  const sessions = book.sessions.filter(r =>
    normalizeEscalao(r.escalao, r.escalao) === label && !r.archived &&
    r.date >= monday && r.date <= sunday && r.status !== "cancelado");
  const occ = HandballGestao.gestaoOccurrences(store, monday, sunday,
    { includeFap: true }).filter(o =>
    normalizeEscalao(o.escalao, o.escalao) === label && o.status !== "cancelado");
  const hhmm = v => { const m = String(v || "").match(/^(\d{2}):(\d{2})$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  let minutes = 0, load = 0;
  sessions.forEach(r => { const d = Number(r.durationMin) || 0;
    minutes += d; load += Math.round(d * (Number(r.intensity) || 0)); });
  occ.forEach(o => { const a = hhmm(o.startTime), b = hhmm(o.endTime);
    if (a != null && b != null && b > a) minutes += b - a; });
  return { minutes, load, sessions: sessions.length, events: occ.length,
    source: "fallback" };
}
function coachRepeatedAbsences(store, label, today) {
  const helper = gestaoHelper(HandballGestao.gestaoRepeatedAbsences);
  if (helper) {
    try {
      const out = helper(store, label, today);
      const rows = Array.isArray(out) ? out : out?.rows;
      if (Array.isArray(rows)) return rows.map(r => ({
        numero: r.numero ?? null, nome: r.nome || r.name || "",
        ausentes: Number(r.ausentes ?? r.absences ?? r.faltas) || 0,
        convocadas: Number(r.convocadas ?? r.total ?? r.denominador) || 0,
        occurrence: r.lastOccurrenceId || r.occurrenceId || r.occurrence || "" }))
        .filter(r => r.nome && r.ausentes >= 2);
    } catch { /* fallback abaixo */ }
  }
  const from = HandballGestao.gestaoAddDays(today, -27);
  const occ = HandballGestao.gestaoOccurrences(store, from, today,
    { includeFap: true }).filter(o =>
    normalizeEscalao(o.escalao, o.escalao) === label && o.status !== "cancelado");
  const byAthlete = new Map();
  occ.forEach(o => (o.participants || []).filter(p => p.convocada !== false)
    .forEach(p => {
      const key = HandballGestao.gestaoAthleteKey(p);
      const row = byAthlete.get(key) || { numero: p.numero ?? null,
        nome: p.nome, ausentes: 0, convocadas: 0, occurrence: "" };
      row.convocadas++;
      if (p.presenca === "ausente") { row.ausentes++; row.occurrence = o.occurrenceId; }
      byAthlete.set(key, row);
    }));
  return [...byAthlete.values()].filter(r => r.ausentes >= 2)
    .sort((a, b) => b.ausentes - a.ausentes || b.convocadas - a.convocadas);
}

function teamIdentityFor(store, esc) {
  const prefs = HandballCoachCoverage.normalizeCoachOsPrefs(store?.coachOs)
    .escaloes[esc.key] || {};
  const mineKey = HandballOrganization.teamEntityFor(store?.minhaEquipa, esc.label).clubKey;
  const orgTeam = (store?.organizacao?.teams || []).find(t => t.id === prefs.teamEntityId) ||
    (store?.organizacao?.teams || []).find(t =>
      normalizeEscalao(t.escalao) === esc.label && t.clubKey === mineKey);
  if (orgTeam) return { clubId: orgTeam.clubId, clubName: orgTeam.clubName,
    teamEntityId: orgTeam.id, teamEntityName: orgTeam.name };
  const ent = HandballOrganization.teamEntityFor(store?.minhaEquipa, esc.label);
  return { clubId: prefs.clubId || ent.clubId,
    clubName: prefs.clubName || ent.clubName,
    teamEntityId: prefs.teamEntityId || ent.teamEntityId,
    teamEntityName: prefs.teamEntityName || ent.teamEntityName };
}
function candidatesOf(store, label) {
  const out = [store?.minhaEquipa];
  (store?.games || []).forEach(g => {
    if (normalizeEscalao(g.escalao) === label && g.teamName) out.push(g.teamName); });
  (store?.treinos || []).forEach(s => {
    if (normalizeEscalao(s.escalao) === label && s.teamName) out.push(s.teamName); });
  return [...new Set(out.filter(Boolean))];
}
function nextFixture(store, esc, candidates, today, now) {
  const block = store?.fap?.escaloes?.[esc.key] || {};
  const seen = new Set(), rows = [];
  [...(block.calendario || []), ...(block.jogos || [])].forEach(raw => {
    const data = fixtureDate(raw?.data || raw?.date || raw?.dataJogo);
    if (!data || data < today || (raw.golosCasa != null && raw.golosFora != null)) return;
    const id = String(raw.id || raw.jogoNum || `${data}|${raw.casa}|${raw.fora}`);
    if (seen.has(id)) return; seen.add(id);
    const home = candidates.some(c => same(c, raw.casa));
    const away = candidates.some(c => same(c, raw.fora));
    if (!home && !away) return;
    const oppRaw = home ? raw.fora : raw.casa, mineRaw = home ? raw.casa : raw.fora;
    rows.push({ ...raw, data, mineHome: home,
      opponent: HandballOrganization.teamEntityFor(oppRaw, esc.label).teamEntityName,
      opponentRaw: oppRaw,
      mine: HandballOrganization.teamEntityFor(mineRaw, esc.label).teamEntityName,
      mineRaw,
      competicao: raw.competicao || block.competicao || "",
      countryName: raw.countryName || raw.pais || block.countryName || block.pais || "Portugal",
      phaseLabel: HandballOrganization.parseCompetition(
        raw.competicao || block.competicao || "", { escalao: esc.label,
          season: block.epoca || block.season, zone: raw.zona || block.zona,
          phaseName: raw.faseNome || block.faseNome }).phaseLabel });
  });
  rows.sort((a, b) => String(a.data + (a.hora || "99")).localeCompare(String(b.data + (b.hora || "99"))));
  const next = rows[0] || null;
  if (!next) return null;
  const days = Math.round((Number(new Date(next.data + "T12:00:00")) -
    Number(new Date(today + "T12:00:00"))) / 86400000);
  let hours = null;
  const hm = String(next.hora || "").match(/^(\d{1,2})[:h](\d{2})/);
  if (hm) { const at = new Date(next.data + "T" + hm[1].padStart(2, "0") + ":" + hm[2] + ":00");
    hours = Math.round((Number(at) - Number(now)) / 3600000); }
  return { ...next, days, hours,
    countdown: days === 0 ? (hours != null && hours >= 0 ? "hoje · faltam " + hours + " h" : "hoje")
      : days === 1 ? "amanhã" : "faltam " + days + " dias" };
}
function weekTrainings(store, label, today) {
  const d = new Date(today + "T12:00:00");
  const monday = addDays(today, -((d.getDay() + 6) % 7));
  const sunday = addDays(monday, 6);
  const sessions = (store?.treinos || [])
    .filter(s => normalizeEscalao(s.escalao) === label &&
      fixtureDate(s.date) >= monday && fixtureDate(s.date) <= sunday)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const done = sessions.filter(s => fixtureDate(s.date) <= today);
  const planned = sessions.filter(s => fixtureDate(s.date) > today);
  let present = 0, roster = 0, load = 0, minutes = 0;
  done.forEach(s => (s.presencas || []).forEach(p => { roster++;
    if (p.presente) { present++; minutes += Number(p.duracaoMin) || 0;
      load += Math.round((Number(p.carga) || 0) * (Number(p.duracaoMin) || 0)); } }));
  return { monday, sunday, sessions, done: done.length, planned: planned.length,
    present, roster, load, minutes,
    focus: [...new Set(sessions.map(s => s.focus).filter(Boolean))] };
}
function athleteLoad(store, label, today) {
  const since = addDays(today, -13), map = new Map();
  const row = (cipa, numero, nome) => {
    const key = cipa ? "cipa:" + cipa : "num:" + (numero ?? "") + ":" +
      semAcentos(String(nome || "")).toLowerCase();
    if (!map.has(key)) map.set(key, { key, numero: numero ?? null,
      nome: semAcentos(String(nome || "")).trim(), gameMinutes: 0,
      trainMinutes: 0, rpeLoad: 0, sessions: 0, lastRpe: null, lastDate: "" });
    const r = map.get(key);
    if (numero != null) r.numero = numero;
    if (nome && !r.nome) r.nome = semAcentos(String(nome)).trim();
    return r;
  };
  (store?.games || []).filter(g => g.finished && !g.teste && !g.isTest &&
    normalizeEscalao(g.escalao) === label && fixtureDate(g.date) >= since &&
    fixtureDate(g.date) <= today).forEach(g => {
    const roster = g.rosters?.MinhaEquipa || [];
    const byCourt = g.minutesByCourt?.MinhaEquipa || {};
    const entries = Object.keys(byCourt).length ? Object.entries(byCourt)
      : Object.entries(g.minutesByCipa || {}).filter(([k]) =>
          roster.some(pl => String(pl[2] || pl[1]) === String(k)));
    entries.forEach(([key, sec]) => {
      const pl = roster.find(p => String(p[2] || p[1]) === String(key) ||
        String(p[1]) === String(key) || String(p[0] + " " + p[1]) === String(key));
      if (!pl && !Object.keys(byCourt).length) return;
      row(pl?.[2] || (Object.keys(byCourt).length ? null : key), pl?.[0],
        pl?.[1] || key).gameMinutes += (Number(sec) || 0) / 60;
    });
  });
  (store?.treinos || []).filter(s => normalizeEscalao(s.escalao) === label &&
    fixtureDate(s.date) >= since && fixtureDate(s.date) <= today)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .forEach(s => (s.presencas || []).forEach(p => {
      if (!p.presente) return;
      const r = row(p.cipa, p.numero, p.nome);
      r.trainMinutes += Number(p.duracaoMin) || 0;
      r.rpeLoad += Math.round((Number(p.carga) || 0) * (Number(p.duracaoMin) || 0));
      r.sessions++; r.lastRpe = Number(p.carga) || null; r.lastDate = fixtureDate(s.date);
    }));
  const rows = [...map.values()].map(r => ({ ...r,
    gameMinutes: Math.round(r.gameMinutes), trainMinutes: Math.round(r.trainMinutes),
    totalMinutes: Math.round(r.gameMinutes + r.trainMinutes),
    reasons: [
      r.gameMinutes >= COACH_OS_LIMITS.gameMinutes14 ? "minutos de jogo altos" : "",
      r.gameMinutes + r.trainMinutes >= COACH_OS_LIMITS.totalMinutes14 ? "carga total alta" : "",
      r.rpeLoad >= COACH_OS_LIMITS.rpeLoad14 ? "RPE×min alto" : "",
      r.lastRpe >= COACH_OS_LIMITS.lastRpe ? "último RPE " + r.lastRpe : ""
    ].filter(Boolean) }))
    .sort((a, b) => b.totalMinutes - a.totalMinutes || b.rpeLoad - a.rpeLoad);
  return { since, rows, flagged: rows.filter(r => r.reasons.length) };
}
function teamState(store, label, candidates) {
  const games = (store?.games || []).filter(g => g.finished && !g.teste && !g.isTest &&
    normalizeEscalao(g.escalao) === label &&
    candidates.some(c => same(c, g.teamName)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const st = { games: games.length, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0,
    xg: 0, xgShots: 0, xgAgainst: 0, xgAgainstShots: 0, perdas: 0, form: [] };
  games.forEach(g => { let gf = 0, ga = 0;
    (g.events || []).forEach(e => { if (!e || isAnnulledEvent(e)) return;
      const x = xgOf(e);
      if (e.equipa === "MinhaEquipa") {
        if (e.resultado === "Golo") gf++;
        if (x != null) { st.xg += x; st.xgShots++; }
        if (["Perda Bola", "Falha Técnica", "Roubo Sofrido"].includes(e.resultado)) st.perdas++;
      } else if (e.equipa === "Adversário") {
        if (e.resultado === "Golo") ga++;
        if (x != null) { st.xgAgainst += x; st.xgAgainstShots++; }
      } });
    st.gf += gf; st.ga += ga;
    const r = gf > ga ? "V" : gf < ga ? "D" : "E"; st.form.push(r);
    if (r === "V") st.wins++; else if (r === "D") st.losses++; else st.draws++;
  });
  return st;
}
export function coachOs(store, now = new Date()) {
  const today = iso(now);
  return { today,
    physicalLoad: HandballOrganization.physicalLoad(store || {}, { today, days: 14 }),
    escaloes: COACH_OS_ESCALOES.map(esc => {
    const candidates = candidatesOf(store, esc.label);
    const next = nextFixture(store, esc, candidates, today, now);
    const games = (store?.games || []).filter(g =>
      normalizeEscalao(g.escalao) === esc.label);
    const tendencies = next ? opponentTendencies(games, next.opponentRaw || next.opponent) : null;
    return { ...esc, ...teamIdentityFor(store, esc), candidates, next,
      week: weekTrainings(store, esc.label, today),
      gestao: gestaoWeekSummary(store, esc.label, today),
      gestaoPlannedLoad: coachPlannedLoad(store, esc.label, today),
      gestaoRepeatedAbsences: coachRepeatedAbsences(store, esc.label, today),
      gestaoAlerts: gestaoAlerts(store, today).filter(a=>a.escalao===esc.label)
        .map(a => ({ ...a, ...coachAlertExactTarget(store, a, today) })),
      load: athleteLoad(store, esc.label, today),
      state: teamState(store, esc.label, candidates),
      recovery: HandballRecovery.recoverySummary(store?.recuperacao, esc.label, today),
      recoveryAthletes: HandballRecovery.recoveryAthleteOptions(store, esc.label, candidates),
      priorities: tendencies ? tendencies.highlights.slice(0, 3) : [],
      tendencySample: tendencies ? { jogos: tendencies.totals.jogos,
        remates: tendencies.totals.remates, amostra: tendencies.amostra } : null };
  }) };
}
const fmtDay = d => new Date(d + "T12:00:00")
  .toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });

const recoveryLabel = (list, key) => list.find(x => x.key === key)?.label || "sem registo";
function recoveryHtml(e, today, editingId) {
  const r = e.recovery, athletes = e.recoveryAthletes || [];
  const editing = editingId ? r.latest.find(x => x.id === editingId) ||
    (r.recent || []).find(x => x.id === editingId) : null;
  const athleteIndex = editing ? athletes.findIndex(a =>
    (editing.cipa && a.cipa === editing.cipa) ||
    (!editing.cipa && a.numero === editing.numero &&
      semAcentos(a.nome).toLowerCase() === semAcentos(editing.nome).toLowerCase())) : -1;
  const opts = (list, value) => `<option value="">Sem registo</option>` + list.map(x =>
    `<option value="${x.key}"${value === x.key ? " selected" : ""}>${escHtml(x.label)}</option>`).join("");
  const numOpts = (min, max, value, suffix) => `<option value="">Sem registo</option>` +
    Array.from({ length: max - min + 1 }, (_, j) => { const i = min + j;
      return `<option value="${i}"${value === i ? " selected" : ""}>${i}${suffix}</option>`; }).join("");
  const rows = r.recent.slice(0, 6).map(x => `<div class="recoveryRow ${x.flags.length ? "recoveryFlag" : ""}">
      <span><b>${x.numero != null ? escHtml(x.numero) + " " : ""}${escHtml(x.nome)}</b>
      <em>${escHtml(fmtDay(x.date))} · ${escHtml(recoveryLabel(HandballRecovery.RECOVERY_AVAILABILITY, x.availability))} · prontidão ${escHtml(recoveryLabel(HandballRecovery.RECOVERY_READINESS, x.readiness).toLowerCase())}</em>
      ${x.flags.length ? `<em class="recoveryAlert">${escHtml(x.flags.join(" · "))}</em>` : ""}
      ${x.notes ? `<em>${escHtml(x.notes)}</em>` : ""}</span>
      <span class="recoveryActions"><button type="button" class="hm-btn" data-recovery-edit="${e.key}" data-recovery-id="${escHtml(x.id)}">Editar</button>
      <button type="button" class="hm-btn" data-recovery-delete="${e.key}" data-recovery-id="${escHtml(x.id)}">Apagar</button></span></div>`).join("");
  const id = "recovery-" + e.key;
  return `<section class="coachOsRecovery" aria-label="Recuperação manual ${escHtml(e.short)}">
    <div class="recoveryHead"><div><h4>Recuperação manual · ${escHtml(e.short)}</h4>
      <span>Sono, dor, disponibilidade e prontidão declarados. Sem score mágico nem diagnóstico.</span></div>
      <b>${r.athletes}</b><span>atleta(s) · últimos 7 dias</span></div>
    <div class="recoveryKpis">
      <span><b>${r.availability.disponivel}</b> disponíveis</span>
      <span><b>${r.availability.limitada}</b> limitadas</span>
      <span><b>${r.availability.indisponivel}</b> indisponíveis</span>
      <span><b>${r.readiness.pronta}</b> prontas</span>
      <span><b>${r.readiness.cautela}</b> cautela</span>
      <span><b>${r.readiness["nao-pronta"]}</b> não prontas</span>
      <span><b>${r.sleepAverage == null ? "—" : String(r.sleepAverage).replace(".", ",") + " h"}</b> sono médio (n=${r.sleepN})</span>
      <span><b>${r.flagged.length}</b> com sinal visível</span></div>
    ${rows || `<p class="recoveryEmpty">Sem registos nos últimos 7 dias neste escalão. Regista abaixo; sénior e Sub18 nunca se misturam.</p>`}
    <div class="recoveryForm" data-recovery-form="${e.key}">
      <input type="hidden" id="${id}-id" value="${escHtml(editing?.id || "")}">
      <label>Atleta<select id="${id}-athlete"><option value="">Escolher atleta</option>
        ${athletes.map((a, i) => `<option value="${i}"${i === athleteIndex ? " selected" : ""}>${a.numero != null ? escHtml(a.numero) + " · " : ""}${escHtml(a.nome)}</option>`).join("")}</select></label>
      <label>Data<input id="${id}-date" type="date" value="${escHtml(editing?.date || today)}"></label>
      <label>Sono (h)<input id="${id}-sleep" type="number" min="0" max="16" step="0.5" inputmode="decimal" placeholder="7,5" value="${editing?.sleepHours ?? ""}"></label>
      <label>Qualidade sono<select id="${id}-quality">${numOpts(1, 5, editing?.sleepQuality, "/5")}</select></label>
      <label>Dor<select id="${id}-pain">${numOpts(0, 10, editing?.pain, "/10")}</select></label>
      <label>Zona da dor<input id="${id}-area" maxlength="60" placeholder="Ex.: joelho direito" value="${escHtml(editing?.painArea || "")}"></label>
      <label>Disponibilidade<select id="${id}-availability">${opts(HandballRecovery.RECOVERY_AVAILABILITY, editing?.availability)}</select></label>
      <label>Prontidão declarada<select id="${id}-readiness">${opts(HandballRecovery.RECOVERY_READINESS, editing?.readiness)}</select></label>
      <label class="recoveryNotes">Nota<input id="${id}-notes" maxlength="500" placeholder="Nota curta, sem diagnóstico" value="${escHtml(editing?.notes || "")}"></label>
      <div class="recoverySave"><button type="button" class="hm-btn hm-btn-primary" data-recovery-save="${e.key}">${editing ? "Guardar alterações" : "Registar recuperação"}</button>
      ${editing ? `<button type="button" class="hm-btn" data-recovery-cancel="${e.key}">Cancelar edição</button>` : ""}</div>
    </div>
    ${athletes.length ? "" : `<p class="recoveryEmpty">Sem atletas conhecidas neste escalão na base. Sincroniza plantéis/jogos ou regista treino; a app não inventa plantel.</p>`}
    <small>Sinais descritivos: sono &lt;${HandballRecovery.RECOVERY_LIMITS.sleepHours} h, qualidade ≤${HandballRecovery.RECOVERY_LIMITS.sleepQuality}/5, dor ≥${HandballRecovery.RECOVERY_LIMITS.pain}/10, disponibilidade limitada/indisponível ou prontidão cautela/não pronta. Não combinam num score.</small>
  </section>`;
}
function escalaoHtml(e, crest, today, editingId, prefs, store) {
  const n = e.next, w = e.week, s = e.state;
  const nextHtml = n ? `<div class="coachOsNext">
      <div class="coachOsCount"><b>${escHtml(n.countdown)}</b><span>próximo jogo</span></div>
      <div class="coachOsMatch">${crest ? crest(n.mine, e.label) : ""}
        <div><b>${escHtml(n.mine)} x ${escHtml(n.opponent)}</b>
        <span>${escHtml(fmtDay(n.data))}${n.hora ? " · " + escHtml(n.hora) : ""}${n.jornada ? " · " + escHtml(n.jornada) : ""}</span>
        <span>${escHtml(n.countryName || "Portugal")} · ${escHtml(n.competicao || "")}${n.phaseLabel ? " · " + escHtml(n.phaseLabel) : ""}${n.recinto ? " · " + escHtml(n.recinto) : ""} · ${n.mineHome ? "casa" : "fora"}</span></div>
        ${crest ? crest(n.opponent, e.label) : ""}</div></div>`
    : `<div class="coachEmpty"><b>Sem próximo jogo no calendário guardado.</b>
       <span>Sincroniza a Drive para receber o calendário FAP deste escalão.</span></div>`;
  const loadRows = e.load.rows.slice(0, 5).map(r => `<div class="coachOsRow ${r.reasons.length ? "coachOsRisk" : ""}">
      <span><b>${r.numero != null ? escHtml(r.numero) + " " : ""}${escHtml(r.nome)}</b>
      ${r.reasons.length ? `<em>${escHtml(r.reasons.join(" · "))}</em>` : ""}</span>
      <span class="coachOsNums">${r.gameMinutes}' jogo · ${r.trainMinutes}' treino · <b>${r.totalMinutes}'</b></span>
      <span class="coachOsBar"><i style="width:${Math.min(100, Math.round(100 * r.totalMinutes / COACH_OS_LIMITS.totalMinutes14))}%"></i></span></div>`).join("");
  const prio = e.priorities.length ? e.priorities.map(p =>
      `<li><b>${escHtml(p.title)}.</b> ${escHtml(p.text)}</li>`).join("")
    : `<li>${n ? "Sem tendência destacável: amostra " +
        escHtml(e.tendencySample?.amostra || "sem registo") + " (" +
        (e.tendencySample?.remates || 0) + " remates em " +
        (e.tendencySample?.jogos || 0) + " jogo(s) registados contra " +
        escHtml(n.opponent) + "). Não inventar plano." : "Sem adversária definida."}</li>`;
  const interview = prefs.escaloes[e.key];
  const show = key => prefs.sections.includes(key);
  const featured = interview.jogoDestaqueId
    ? (store?.games || []).find(g => String(g.id) === interview.jogoDestaqueId) : null;
  const daysToGoal = interview.objetivoData
    ? Math.round((Number(new Date(interview.objetivoData + "T12:00:00")) -
        Number(new Date(today + "T12:00:00"))) / 86400000) : null;
  const interviewHtml = (interview.objetivo || interview.meta ||
      interview.referencia || interview.habitos.length || featured)
    ? `<section class="coachOsInterview"><h4>Objectivo e hábitos · entrevista</h4>
      ${interview.objetivo ? `<span><b>${escHtml(interview.objetivo)}</b>${interview.objetivoData ? " · " + escHtml(fmtDay(interview.objetivoData)) + (daysToGoal >= 0 ? " (faltam " + daysToGoal + " dia(s))" : " (data passada)") : ""}</span>` : ""}
      ${interview.meta ? `<span>Meta: ${escHtml(interview.meta)}</span>` : ""}
      ${interview.referencia ? `<span>Referência: ${escHtml(interview.referencia)}</span>` : ""}
      ${featured ? `<span>Jogo em destaque: ${escHtml(featured.date || "")} · ${escHtml(featured.teamName || "")} x ${escHtml(featured.oppName || "")}</span>` : ""}
      ${interview.habitos.length ? `<span>Hábitos hoje: ${interview.habitos.map(h =>
        (interview.habitChecks[today]?.[h]?.done ? "✓ " : "○ ") + escHtml(h)).join(" · ")}</span>` : ""}
      </section>` : "";
  return `<article class="hm-card coachOsCard coachOs-${e.key}">
    <header><span class="coachOsBadge">${escHtml(e.short)}</span>
      <div><h3>${escHtml(e.teamEntityName || e.label)}</h3><span>${escHtml(e.clubName || "")} · escalão ${escHtml(e.label)} · Coach OS</span></div>
      <span class="coachOsForm">${s.form.map(r =>
        `<span class="formPill form ${r}">${r}</span>`).join("") || "sem jogos"}</span></header>
    ${nextHtml}${interviewHtml}
    <div class="coachOsGrid">
      ${show("semana") ? `<section class="coachOsMini coachOsWeek"><h4>Semana de treinos</h4>
        <b>${w.done}/${w.done + w.planned}</b><span>sessões feitas/registadas · ${escHtml(fmtDay(w.monday))}–${escHtml(fmtDay(w.sunday))}</span>
        <span>Presenças ${w.present}/${w.roster} (${pct(w.present, w.roster)}) · carga RPE×min ${w.load}</span>
        <span>${w.focus.length ? "Foco: " + escHtml(w.focus.join(" · ")) : "Sem foco registado esta semana."}</span>
        <span>Gestão: ${e.gestao.events.length} evento(s) · convocadas ${e.gestao.convocadas} · não responderam ${e.gestao.naoRespondidas}/${e.gestao.convocadas} · confirmaram ${e.gestao.confirmadas}/${e.gestao.convocadas} · não vêm ${e.gestao.naoVem}/${e.gestao.convocadas}</span>
        <span>Presenças recentes ${e.gestao.presencasRecentes}/${e.gestao.denominadorRecente} · ausentes ${e.gestao.faltasRecentes}/${e.gestao.denominadorRecente}</span>
        <span>Carga prevista da semana: <b>${e.gestaoPlannedLoad.minutes}'</b> planeados · intensidade×min ${e.gestaoPlannedLoad.load} · ${e.gestaoPlannedLoad.sessions} sessão(ões) planeada(s) · ${e.gestaoPlannedLoad.events} evento(s)</span>
        ${e.gestaoRepeatedAbsences.length?e.gestaoRepeatedAbsences.slice(0,4).map(r=>`<button type="button" class="hm-btn coachGestaoBtn" data-coach-gestao-tab="agenda"${r.occurrence?` data-coach-gestao-occurrence="${escHtml(r.occurrence)}"`:""} data-coach-gestao-escalao="${escHtml(e.label)}">Faltas repetidas · ${r.numero!=null?escHtml(r.numero)+" ":""}${escHtml(r.nome)} · ausente ${r.ausentes}/${r.convocadas} convocatórias (28 dias)</button>`).join(""):`<span>Sem faltas repetidas (≥2 ausências/28 dias) neste escalão.</span>`}
        ${e.gestaoAlerts.length?e.gestaoAlerts.slice(0,4).map(a=>`<button type="button" class="hm-btn coachGestaoBtn" data-coach-gestao-tab="${escHtml(a.tab||a.ref)}"${a.record?` data-coach-gestao-record="${escHtml(a.record)}"`:""}${a.occurrence?` data-coach-gestao-occurrence="${escHtml(a.occurrence)}"`:""} data-coach-gestao-escalao="${escHtml(e.label)}">⚠ ${escHtml(a.title)} · ${escHtml(a.detail)}</button>`).join(""):`<span>Sem alertas de gestão.</span>`}
        ${e.gestao.next.length?e.gestao.next.map(o=>`<button type="button" class="hm-btn coachGestaoBtn" data-coach-gestao-tab="agenda" data-coach-gestao-occurrence="${escHtml(o.occurrenceId)}" data-coach-gestao="${escHtml(o.occurrenceId)}" data-coach-gestao-escalao="${escHtml(e.label)}">${escHtml(fmtDay(o.date))} ${escHtml(o.startTime||"")} · ${escHtml(GESTAO_TYPES.find(t=>t.key===o.type)?.label||o.type)} · ${escHtml(o.title)} · não responderam ${o.counts.intencao["nao-respondeu"]}/${o.counts.convocadas}</button>`).join(""):`<span>Sem próximo evento de gestão registado.</span>`}
        </section>` : ""}
      ${show("estado") ? `<section class="coachOsMini coachOsState"><h4>Estado da equipa</h4>
        <b>${s.wins}V ${s.draws}E ${s.losses}D</b><span>últimos ${s.games} jogo(s) terminados</span>
        <span>Golos ${s.gf}–${s.ga} · xG ${f2(s.xg)} (n=${s.xgShots}) contra ${f2(s.xgAgainst)} (n=${s.xgAgainstShots})</span>
        <span>Perdas sem remate registadas: ${s.perdas}</span></section>` : ""}
      ${show("carga") ? `<section class="coachOsMini coachOsLoad"><h4>Carga 14 dias · atletas em risco</h4>
        ${loadRows || `<span>Sem minutos de jogo nem treinos registados desde ${escHtml(fmtDay(e.load.since))}.</span>`}
        <small>Risco = carga registada: jogo ≥${COACH_OS_LIMITS.gameMinutes14}', total ≥${COACH_OS_LIMITS.totalMinutes14}', RPE×min ≥${COACH_OS_LIMITS.rpeLoad14} ou último RPE ≥${COACH_OS_LIMITS.lastRpe}. Não é diagnóstico.</small></section>` : ""}
      ${show("prioridades") ? `<section class="coachOsMini coachOsPrio"><h4>Prioridades da adversária</h4>
        <ul>${prio}</ul></section>` : ""}
    </div>${show("recuperacao") ? recoveryHtml(e, today, editingId) : ""}</article>`;
}
export function coachOsHtml(store, now = new Date(), crest = null, options = {}) {
  const os = coachOs(store, now);
  const prefs = HandballCoachCoverage.normalizeCoachOsPrefs(store?.coachOs);
  const accent = HandballCoachCoverage.COACH_OS_ACCENTS
    .find(a => a.key === prefs.accent);
  return `<section class="coachOs" aria-label="Coach OS" style="--coach-accent:${accent.color}">
    <div class="coachOsHead"><div><p class="sectionLead">Coach OS</p>
      <p class="sectionQuestion">Próximo jogo, semana, carga, recuperação e prioridades num ecrã.</p></div>
      <span>Equipas separadas por rendimento · só dados registados</span></div>
    <div class="coachOsCols">${os.escaloes.map(e => escalaoHtml(e, crest, os.today, options.recoveryEditing?.[e.key], prefs, store)).join("")}</div>
    ${(() => { const multi = os.physicalLoad.rows.filter(r =>
        Object.keys(r.byTeam || {}).length > 1).slice(0, 6);
      return multi.length ? `<section class="coachOsPhysical"><h4>Carga física total · atleta global</h4>
        <p>Minutos somam entre equipas porque o corpo é um. Rendimento continua separado por equipa/escalão; isto não é score nem diagnóstico.</p>
        ${multi.map(r => `<div class="coachOsRow"><span><b>${r.numero != null ? escHtml(r.numero) + " " : ""}${escHtml(r.nome)}</b>
          <em>${Object.values(r.byTeam).map(b => escHtml(b.teamEntityName) + " " + b.totalMinutes + "'").join(" · ")}</em></span>
          <span class="coachOsNums">${r.gameMinutes}' jogo · ${r.trainMinutes}' treino · <b>${r.totalMinutes}' total</b></span></div>`).join("")}
        </section>` : ""; })()}
  </section>`;
}
export const HandballCoachOs = Object.freeze({ coachOs, coachOsHtml,
  COACH_OS_ESCALOES, COACH_OS_LIMITS,
  gestaoPlannedLoad: coachPlannedLoad, gestaoRepeatedAbsences: coachRepeatedAbsences,
  gestaoAlertExactTarget: coachAlertExactTarget });
