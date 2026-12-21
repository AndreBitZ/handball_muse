// handball_muse 17-pacote-prioritario.mjs - nucleo puro do pacote
// prioritario: reconciliacao oficial, foco numa jogadora, tiles Hoje,
// avaliacao defensiva pos-jogo e offsets de video por parte.
// Sem DOM, sem dados embebidos, sem inventar tempos/7m oficiais.
import { semAcentos, xgOf, pairInfo } from "./01-utils-xg.mjs?v=v8.64.0";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.64.0";

const norm = v => semAcentos(String(v || "")).toLowerCase()
  .replace(/\b(fc|ac|cd|sc|ad|csc|cdc|ca|arc|acd|cj)\b/g, " ")
  .replace(/[^a-z0-9]+/g, " ").trim();
const num = v => Number.isFinite(Number(v)) ? Number(v) : null;
const clone = v => JSON.parse(JSON.stringify(v));
const SHOTS = ["Golo", "Defesa", "Fora / Poste"];

export const DASHBOARD_TILES = Object.freeze([
  { id: "base", label: "Jogos e eventos na base" },
  { id: "atletas", label: "Atletas com CIPA" },
  { id: "ultimo-jogo", label: "Ultimo jogo" },
  { id: "sincronizacao", label: "Sincronizacao Drive" },
  { id: "forma", label: "Forma recente" },
  { id: "ataque-defesa", label: "Ataque e defesa" },
  { id: "fap", label: "Dados FAP" },
  { id: "reconciliacao", label: "Reconciliacao pendente" },
  { id: "treino", label: "Carga de treino" },
  { id: "alvos", label: "Alvos do ultimo jogo" }
]);
export const DEFAULT_DASHBOARD_TILES = Object.freeze(["base", "atletas", "ultimo-jogo", "sincronizacao"]);
export function weekendWindow(now=new Date()){
  const d=new Date(now); d.setHours(12,0,0,0); const day=d.getDay();
  const toSat=day===0?-1:6-day; const sat=new Date(d); sat.setDate(d.getDate()+toSat);
  const sun=new Date(sat); sun.setDate(sat.getDate()+1);
  const iso=x=>x.toISOString().slice(0,10);
  return {sabado:iso(sat),domingo:iso(sun),inicio:iso(sat),fim:iso(sun)};
}
const fixtureDate=v=>{const t=String(v||"").trim();
  let m=t.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m)return `${m[1]}-${m[2]}-${m[3]}`;
  m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:"";};
export function weekendFixtures(fap,minhaEquipa,now=new Date()){
  const w=weekendWindow(now),out=[];
  const candidates=(Array.isArray(minhaEquipa)?minhaEquipa:[minhaEquipa]).filter(Boolean);
  let totalCalendario=0,calendarioNaJanela=0,futuros=0,equipaUsada=""; const porEscalao={};
  const labels={senior:"Sénior Feminino",sub18:"Sub18 Feminino"};
  Object.entries((fap&&fap.escaloes)||{}).forEach(([key,esc])=>{
    const rows=[...((esc&&esc.calendario)||[]),...((esc&&esc.jogos)||[])];
    const seen=new Set();
    totalCalendario+=(esc&&esc.calendario||[]).length;
    porEscalao[key]={calendario:(esc&&esc.calendario||[]).length,janela:0};
    rows.forEach(raw=>{
      const j={...raw,data:fixtureDate(raw&&(raw.data||raw.date||raw.dataJogo))};
      if(j.data>=w.inicio&&j.golosCasa==null)futuros++;
      if(!j.data||j.data<w.inicio||j.data>w.fim)return;
      const id=String(j.id||j.jogoNum||`${j.data}|${j.casa}|${j.fora}`);
      if(seen.has(id))return;seen.add(id);calendarioNaJanela++;porEscalao[key].janela++;
      const hit=candidates.find(c=>teamMatches(c,j.casa)||teamMatches(c,j.fora));
      if(candidates.length&&!hit)return;
      if(hit&&!equipaUsada)equipaUsada=hit;
      out.push({...j,escalaoKey:key,escalao:(esc&&esc.label)||labels[key]||key,
        competicao:(esc&&esc.competicao)||"",realizado:j.golosCasa!=null&&j.golosFora!=null});
    });
  });
  return {janela:w,jogos:out.sort((a,b)=>String(a.data+a.hora).localeCompare(String(b.data+b.hora))),
    diagnostico:{totalCalendario,calendarioNaJanela,futuros,porEscalao,equipaUsada,candidatos:candidates,
      semCalendario:totalCalendario===0,semMatch:candidates.length>0&&calendarioNaJanela>0&&out.length===0}};
}
export function normalizeDashboardTiles(value) {
  const valid = new Set(DASHBOARD_TILES.map(t => t.id));
  const out = [];
  (Array.isArray(value) ? value : []).forEach(id => {
    if (valid.has(id) && !out.includes(id)) out.push(id);
  });
  return out.length ? out : [...DEFAULT_DASHBOARD_TILES];
}

function teamMatches(a, b) { return HandballIdentity.sameTeamIdentity(a,b); }
export function findFapGame(game, fap) {
  if (!game || !fap || !fap.escaloes) return null;
  const key = game.escalao === "Sénior Feminino" ? "senior" :
    game.escalao === "Sub18 Feminino" ? "sub18" : null;
  if (!key) return null;
  const jogos = ((fap.escaloes[key] || {}).jogos || []);
  const ids = [game.fpaGameId, game.fpaGameNumber].filter(Boolean).map(String);
  let best = null;
  jogos.forEach(j => {
    const direct = teamMatches(game.teamName, j.casa) && teamMatches(game.oppName, j.fora);
    const swapped = teamMatches(game.teamName, j.fora) && teamMatches(game.oppName, j.casa);
    const idHit=ids.includes(String(j.id)) || ids.includes(String(j.jogoNum));
    if (!direct && !swapped && !idHit) return;
    let score = direct||swapped ? 40 : 0;
    if (idHit) score += 100;
    if (game.jornada && j.jornada === game.jornada) score += 30;
    if (game.date && j.data === game.date) score += 30;
    const cand={ game: j, orientation: swapped&&!direct ? "fora" : "casa", score,
        reason: score >= 140 ? "ID FPA e equipas" : idHit ? "ID FPA (nomes variantes/divergentes)" : score >= 100 ? "jornada, data e equipas" : "equipas" };
    if (!best || score > best.score) best=cand;
    else if(score===best.score && String(best.game.id)!==String(j.id)) best={...best,ambiguous:true,candidates:[best.game,j]};
  });
  return best&&best.ambiguous?{...best,matched:false,reason:"Correspondência FAP ambígua: revisão, sem escolher por inventar."}:best;
}

function appCounts(events, equipa) {
  const evs = events.filter(e => e.equipa === equipa);
  return {
    golos: evs.filter(e => e.resultado === "Golo").length,
    exclusoes: evs.filter(e => e.resultado === "Exclusão 2'").length,
    desqualificacoes: evs.filter(e => e.resultado === "Desqualificação").length,
    seteTentativas: evs.filter(e => e.tipo === "7m" && SHOTS.includes(e.resultado)).length,
    seteGolos: evs.filter(e => e.tipo === "7m" && e.resultado === "Golo").length,
    temposGolos: evs.filter(e => e.resultado === "Golo" && e.t != null && Number.isFinite(Number(e.t)))
      .map(e => Number(e.t)).sort((a, b) => a - b)
  };
}
function officialSeven(boletimSide, fapGame, side) {
  const rows = boletimSide || [];
  const pick = obj => {
    if (!obj) return null;
    const tent = num(obj.seteTentativas ?? obj.tentativas7m ?? obj.sete_m_tentativas);
    const golos = num(obj.seteGolos ?? obj.golos7m ?? obj.sete_m_golos);
    return tent == null && golos == null ? null : { tentativas: tent, golos };
  };
  const fromRows = rows.map(pick).filter(Boolean);
  if (fromRows.length) return {
    tentativas: fromRows.reduce((n, x) => n + (x.tentativas || 0), 0),
    golos: fromRows.reduce((n, x) => n + (x.golos || 0), 0)
  };
  return pick(side === "casa" ? fapGame.seteCasa : fapGame.seteFora) || pick(fapGame.sete && fapGame.sete[side]);
}
function officialTimes(fapGame, side) {
  const raw = (side === "casa" ? fapGame.temposGolosCasa : fapGame.temposGolosFora) ||
    (fapGame.temposGolos && fapGame.temposGolos[side]) || null;
  if (!Array.isArray(raw)) return null;
  return raw.map(num).filter(v => v != null).sort((a, b) => a - b);
}
function playerKeyApp(e) {
  return e.cipa ? "cipa:" + e.cipa : "num:" + (e.numero ?? "") + ":" + norm(e.jogadora);
}
function playerKeyOfficial(p) {
  return p.cipa ? "cipa:" + p.cipa : "num:" + (p.numero ?? "") + ":" + norm(p.nomeCurto || p.nome);
}

export function reconcileGame(game, fap) {
  const found = findFapGame(game, fap);
  if (!found || found.ambiguous) return { matched: false, ambiguous:!!(found&&found.ambiguous), reason: found&&found.reason||"Sem jogo FAP correspondente neste escalao na base sincronizada.",
    differences: [], proposals: [], teams: [], players: [] };
  const fg = found.game;
  const sides = [
    { app: "MinhaEquipa", team: game.teamName, officialSide: found.orientation,
      officialTeam: found.orientation === "casa" ? fg.casa : fg.fora,
      officialGoals: found.orientation === "casa" ? fg.golosCasa : fg.golosFora },
    { app: "Adversário", team: game.oppName, officialSide: found.orientation === "casa" ? "fora" : "casa",
      officialTeam: found.orientation === "casa" ? fg.fora : fg.casa,
      officialGoals: found.orientation === "casa" ? fg.golosFora : fg.golosCasa }
  ];
  const teams = [], players = [], differences = [], proposals = [];
  sides.forEach(side => {
    const app = appCounts(game.events || [], side.app);
    const boletim = (fg.boletim && fg.boletim[side.officialSide]) || [];
    const boletimGoals = boletim.reduce((n, p) => n + (num(p.golos) || 0), 0);
    const officialExcl = boletim.reduce((n, p) => n + (num(p.exclusoes) || 0), 0);
    const officialDesq = boletim.filter(p => String(p.desqualificacao || "").trim()).length;
    const seven = officialSeven(boletim, fg, side.officialSide);
    const times = officialTimes(fg, side.officialSide);
    teams.push({ ...side, app, official: { golos: num(side.officialGoals), boletimGolos: boletimGoals,
      exclusoes: officialExcl, desqualificacoes: officialDesq, sete: seven, temposGolos: times },
      diff: { golos: (num(side.officialGoals) ?? boletimGoals) - app.golos,
        exclusoes: officialExcl - app.exclusoes,
        desqualificacoes: officialDesq - app.desqualificacoes,
        seteTentativas: seven && seven.tentativas != null ? seven.tentativas - app.seteTentativas : null,
        seteGolos: seven && seven.golos != null ? seven.golos - app.seteGolos : null } });
    if (num(side.officialGoals) != null && num(side.officialGoals) !== boletimGoals)
      differences.push({ kind: "fpa-internal", equipa: side.app, team: side.team,
        text: side.team + ": resultado oficial " + side.officialGoals + " difere da soma do boletim " +
          boletimGoals + ". Guardado como esta; nao corrigir por invencao." });

    const byKey = new Map();
    boletim.forEach(p => byKey.set(playerKeyOfficial(p), { official: p, appEvents: [] }));
    (game.events || []).filter(e => e.equipa === side.app).forEach(e => {
      let key = playerKeyApp(e);
      if (!byKey.has(key)) {
        const alt = [...byKey.entries()].find(([, v]) => v.official &&
          Number(v.official.numero) === Number(e.numero) &&
          HandballIdentity.athleteNameKey(v.official.nomeCurto || v.official.nome) === HandballIdentity.athleteNameKey(e.jogadora));
        if (alt) key = alt[0];
      }
      if (!byKey.has(key)) byKey.set(key, { official: null, appEvents: [] });
      byKey.get(key).appEvents.push(e);
    });
    byKey.forEach((row, key) => {
      const p = row.official;
      const first = row.appEvents[0];
      const appG = row.appEvents.filter(e => e.resultado === "Golo").length;
      const appX = row.appEvents.filter(e => e.resultado === "Exclusão 2'").length;
      const appD = row.appEvents.filter(e => e.resultado === "Desqualificação").length;
      const offG = p ? num(p.golos) || 0 : 0;
      const offX = p ? num(p.exclusoes) || 0 : 0;
      const offD = p && String(p.desqualificacao || "").trim() ? 1 : 0;
      const rec = { key, equipa: side.app, team: side.team,
        numero: p ? p.numero : first && first.numero,
        nome: semAcentos(p ? (p.nomeCurto || p.nome) : (first && first.jogadora) || ""),
        cipa: p && p.cipa ? String(p.cipa) : first && first.cipa ? String(first.cipa) : null,
        app: { golos: appG, exclusoes: appX, desqualificacoes: appD },
        official: { golos: offG, exclusoes: offX, desqualificacoes: offD,
          amarelos: p ? String(p.amarelos || "") : "" },
        diff: { golos: offG - appG, exclusoes: offX - appX, desqualificacoes: offD - appD } };
      players.push(rec);
      [["golos", "Golo"], ["exclusoes", "Exclusão 2'"], ["desqualificacoes", "Desqualificação"]]
        .forEach(([field, resultado]) => {
          const d = rec.diff[field];
          if (!d) return;
          differences.push({ kind: field, equipa: side.app, team: side.team, numero: rec.numero,
            nome: rec.nome, app: rec.app[field], official: rec.official[field], diff: d,
            text: side.team + " nº" + rec.numero + " " + rec.nome + ": " + field +
              " app " + rec.app[field] + " vs FAP " + rec.official[field] });
          proposals.push({ id: [side.app, key, field, d].join("|"), kind: d > 0 ? "add" : "excess",
            field, resultado, count: Math.abs(d), equipa: side.app, team: side.team,
            numero: rec.numero, nome: rec.nome, cipa: rec.cipa,
            candidates: row.appEvents.filter(e => e.resultado === resultado).map(e => e.id),
            label: d > 0 ? "Adicionar " + d + " " + field + " em falta de " + rec.nome
              : "Rever " + Math.abs(d) + " " + field + " a mais de " + rec.nome });
        });
    });
    const t = teams[teams.length - 1];
    if (seven == null) differences.push({ kind: "sete-unavailable", equipa: side.app, team: side.team,
      text: side.team + ": 7m oficial nao vem no boletim recolhido; app tem " + app.seteGolos +
        "/" + app.seteTentativas + " (golos/tentativas), sem comparacao oficial." });
    else if (t.diff.seteTentativas || t.diff.seteGolos)
      differences.push({ kind: "sete", equipa: side.app, team: side.team,
        text: side.team + ": 7m app " + app.seteGolos + "/" + app.seteTentativas +
          " vs FAP " + seven.golos + "/" + seven.tentativas + ". Rever manualmente: o boletim nao diz tipo/zona/tempo de cada 7m." });
    if (times == null) differences.push({ kind: "times-unavailable", equipa: side.app, team: side.team,
      text: side.team + ": tempos oficiais dos golos nao vem no boletim recolhido; tempos da app ficam como registo obtido." });
    else if (JSON.stringify(times) !== JSON.stringify(app.temposGolos))
      differences.push({ kind: "times", equipa: side.app, team: side.team,
        text: side.team + ": tempos de golo app [" + app.temposGolos.join(", ") +
          "] vs FAP [" + times.join(", ") + "]. Rever manualmente antes de editar." });
  });
  return { matched: true, fapGame: fg, orientation: found.orientation, reason: found.reason,
    teams, players, differences, proposals,
    pending: proposals.length };
}

export function applyReconciliation(game, proposal, opts = {}) {
  if (!game || !proposal) throw new Error("Proposta de reconciliacao invalida.");
  // Validar ANTES de tocar em dados: excesso sem candidatos suficientes
  // nao pode anular parte dos eventos e depois falhar sem auditoria.
  let excessTargets = null;
  if (proposal.kind === "excess") {
    const ids = opts.eventIds && opts.eventIds.length ? opts.eventIds : proposal.candidates;
    excessTargets = (game.events || []).filter(ev =>
      ids && ids.includes(ev.id) && ev.resultado === proposal.resultado &&
      ev.equipa === proposal.equipa);
    if (excessTargets.length < proposal.count)
      throw new Error("Nao ha eventos candidatos suficientes para corrigir o excesso. Nada foi alterado.");
    excessTargets = excessTargets.slice(0, proposal.count);
  }
  if (!game.reconciliacao || typeof game.reconciliacao !== "object")
    game.reconciliacao = { decisoes: [], original: null };
  if (!Array.isArray(game.reconciliacao.decisoes)) game.reconciliacao.decisoes = [];
  if (!game.reconciliacao.original) game.reconciliacao.original = {
    at: opts.at || new Date().toISOString(),
    eventIds: (game.events || []).map(e => e.id),
    score: ["MinhaEquipa", "Adversário"].map(eq =>
      (game.events || []).filter(e => e.equipa === eq && e.resultado === "Golo").length)
  };
  const decision = { id: "rec-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    at: opts.at || new Date().toISOString(), proposalId: proposal.id, kind: proposal.kind,
    field: proposal.field, equipa: proposal.equipa, numero: proposal.numero,
    nome: semAcentos(proposal.nome || ""), count: proposal.count, addedEventIds: [], changed: [] };
  if (proposal.kind === "add") {
    for (let i = 0; i < proposal.count; i++) {
      const ev = { id: "reconciliacao-" + Date.now().toString(36) + "-" + i + "-" +
          Math.random().toString(36).slice(2, 7),
        t: null, parte: null, tempoDesconhecido: true, equipa: proposal.equipa,
        numero: proposal.numero, jogadora: semAcentos(proposal.nome || ""),
        cipa: proposal.cipa || null, resultado: proposal.resultado, tipo: null, zona: null,
        situacao: null, origem: "reconciliacao-fap", confianca: "media", confiancaScore: 0.7,
        reconciliacaoId: decision.id,
        nota: "Adicionado por reconciliacao com boletim FAP; tempo/tipo/zona nao inventados." };
      game.events.push(ev); decision.addedEventIds.push(ev.id);
    }
  } else if (proposal.kind === "excess") {
    excessTargets.forEach(ev => {
      decision.changed.push({ eventId: ev.id, before: clone(ev) });
      ev.resultadoOriginalReconciliacao = ev.resultado;
      ev.resultado = proposal.resultado + " anulado reconciliacao";
      ev.reconciliacaoId = decision.id;
      ev.notaReconciliacao = "Original preservado; anulado apos comparacao com boletim FAP.";
    });
  } else throw new Error("Tipo de proposta desconhecido.");
  game.reconciliacao.decisoes.push(decision);
  game.reconciliacao.updatedAt = decision.at;
  game.updatedAt = decision.at;
  return decision;
}
export function undoReconciliation(game, decisionId) {
  const rec = game && game.reconciliacao;
  const idx = rec && Array.isArray(rec.decisoes) ?
    rec.decisoes.findIndex(d => d.id === decisionId) : -1;
  if (idx < 0) return false;
  const d = rec.decisoes[idx];
  if (d.addedEventIds && d.addedEventIds.length)
    game.events = game.events.filter(e => !d.addedEventIds.includes(e.id));
  (d.changed || []).forEach(ch => {
    const i = game.events.findIndex(e => e.id === ch.eventId);
    if (i >= 0) game.events[i] = clone(ch.before);
  });
  rec.decisoes.splice(idx, 1);
  rec.updatedAt = new Date().toISOString();
  game.updatedAt = rec.updatedAt;
  return true;
}

export function focusSummary(game, focus) {
  if (!game || !focus) return null;
  const isFocus=(equipa,cipa,numero)=>equipa===focus.equipa&&
    ((focus.cipa&&String(cipa||"")===String(focus.cipa))||
     (!focus.cipa&&Number(numero)===Number(focus.numero)));
  const evs = (game.events || []).filter(e =>
    !String(e.resultado || "").includes("anulado") &&
    (isFocus(e.equipa,e.cipa,e.numero)||isFocus(e.contraparteEquipa,e.contraparteCipa,e.contraparteNumero)));
  const shots = evs.filter(e => SHOTS.includes(e.resultado));
  return { events: evs.length, goals: evs.filter(e => e.resultado === "Golo").length,
    shots: shots.length, xg: +shots.reduce((n, e) => n + (xgOf(e) || 0), 0).toFixed(2),
    losses: evs.filter(e => { const pair=pairInfo(e);
      return (e.equipa===focus.equipa&&["Perda Bola","Falha Técnica"].includes(e.resultado))||
        (pair&&pair.kind==="roubo"&&isFocus(pair.victim.equipa,pair.victim.cipa,pair.victim.numero)); }).length,
    exclusions: evs.filter(e => e.resultado === "Exclusão 2'").length,
    blocks: evs.filter(e => { const pair=pairInfo(e); return pair&&pair.kind==="bloco"&&isFocus(pair.maker.equipa,pair.maker.cipa,pair.maker.numero); }).length,
    blocksSuffered: evs.filter(e => { const pair=pairInfo(e); return pair&&pair.kind==="bloco"&&isFocus(pair.victim.equipa,pair.victim.cipa,pair.victim.numero); }).length,
    steals: evs.filter(e => { const pair=pairInfo(e); return pair&&pair.kind==="roubo"&&isFocus(pair.maker.equipa,pair.maker.cipa,pair.maker.numero); }).length,
    stealsSuffered: evs.filter(e => { const pair=pairInfo(e); return pair&&pair.kind==="roubo"&&isFocus(pair.victim.equipa,pair.victim.cipa,pair.victim.numero); }).length,
    last: evs.slice(-5) };
}

export const DEFENSIVE_GRADES = Object.freeze([-2, -1, 0, 1, 2]);
export function normalizeDefensiveReview(raw) {
  const grade = v => {
    const n = num(v);
    return n == null ? null : Math.max(-2, Math.min(2, Math.round(n)));
  };
  return { ajuda: grade(raw && raw.ajuda), recuo: grade(raw && raw.recuo),
    duelo: grade(raw && raw.duelo), bloco: grade(raw && raw.bloco),
    nota: semAcentos(String((raw && raw.nota) || "").slice(0, 240)) };
}
export function defensiveSummary(game) {
  const rows = new Map();
  (game && game.events || []).forEach(e => {
    (e.avaliacoesDefensivas || []).forEach(r => {
      const key = [r.equipa, r.cipa || r.numero, norm(r.nome)].join("|");
      if (!rows.has(key)) rows.set(key, { equipa: r.equipa,
        team: r.equipa === "MinhaEquipa" ? game.teamName : game.oppName,
        numero: r.numero, nome: semAcentos(r.nome || ""), n: 0,
        ajuda: [], recuo: [], duelo: [], bloco: [] });
      const row = rows.get(key); row.n++;
      ["ajuda", "recuo", "duelo", "bloco"].forEach(k => {
        if (r[k] != null) row[k].push(r[k]);
      });
    });
  });
  const avg = a => a.length ? +(a.reduce((n, v) => n + v, 0) / a.length).toFixed(2) : null;
  return [...rows.values()].map(r => ({ ...r, ajuda: avg(r.ajuda), recuo: avg(r.recuo),
    duelo: avg(r.duelo), bloco: avg(r.bloco) }))
    .sort((a, b) => String(a.team).localeCompare(String(b.team)) || a.numero - b.numero);
}

export function videoOffsets(game) {
  const raw = game && game.videoOffsets && typeof game.videoOffsets === "object" ? game.videoOffsets : {};
  const legacy = num(game && game.videoOffsetSeconds) || 0;
  return { 1: num(raw[1] ?? raw.parte1) ?? legacy, 2: num(raw[2] ?? raw.parte2) ?? legacy };
}
export function videoSecond(game, event, preRoll = 0) {
  if (!event || event.t == null || !isFinite(Number(event.t))) return null;
  const part = Number(event && event.parte) === 2 ||
    (event && event.parte == null && Number(event.t) >= 1800) ? 2 : 1;
  const base = part === 2 ? Math.max(0, (Number(event && event.t) || 0) - 1800)
    : Number(event && event.t) || 0;
  return Math.max(0, Math.round(videoOffsets(game)[part] + base - (preRoll || 0)));
}
export function playlistAdvance(queue, index) {
  if (!Array.isArray(queue) || !queue.length) return { index: -1, done: true };
  const next = index + 1;
  return next >= queue.length ? { index: queue.length - 1, done: true } : { index: next, done: false };
}

export const HandballPriority = Object.freeze({ DASHBOARD_TILES, DEFAULT_DASHBOARD_TILES,
  normalizeDashboardTiles, weekendWindow, weekendFixtures, findFapGame, reconcileGame, applyReconciliation,
  undoReconciliation, focusSummary, DEFENSIVE_GRADES, normalizeDefensiveReview,
  defensiveSummary, videoOffsets, videoSecond, playlistAdvance });
