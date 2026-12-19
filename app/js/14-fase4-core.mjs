// handball_muse 14-fase4-core.mjs - Fase 4 (desempenho e leitura), nucleo puro.
// Agregados em cache local, mapas temporais, replay por eventos e playlists.
// Sem dados embebidos, sem Drive: a cache e derivada e nunca e verdade.
import { SHOT_RESULTS, xgOf, zoneOfEvent, ratingOfPoints, pairInfo, pairPoints } from "./01-utils-xg.mjs?v=v8.36.0";

const PERDAS = ["Perda Bola", "Falha Técnica", "Roubo Sofrido"];
export const ZONE_LABELS = ["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
export const zoneOf = zoneOfEvent;
// Espelho de pointsOf (03-live-core) para o nucleo puro/worker nao depender
// do registo ao vivo. Se a formula mudar, mudar nos dois sitios.
export function pointsOf(ev, priorExclusions) {
  const xg = xgOf(ev);
  switch (ev.resultado) {
    case "Golo": return xg == null ? 0 : 10 * (1 - xg) + 1;
    case "Defesa": case "Fora / Poste": return xg == null ? 0 : 1 - 10 * xg;
    case "Falha Técnica": case "Perda Bola": return -6;
    case "Roubo Sofrido": return -8;
    case "Bloco Sofrido": return -4;
    case "Bloco": return 4;
    case "Roubo Feito": return 6;
    case "Falta Sofrida": return 1;
    case "7m": return 4;
    case "Exclusão 2'": return -[3, 4, 6][Math.min(priorExclusions || 0, 2)];
    case "Desqualificação": return -12;
    default: return 0;
  }
}
// Hash FNV-1a dos campos que afectam agregados: muda evento, muda hash,
// cache invalida. Nao e seguranca, e deteccao de mudanca.
export function hashGame(g) {
  let h = 0x811c9dc5;
  const mix = s => { s = String(s ?? ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= 0x2f; h = Math.imul(h, 0x01000193); };
  mix(g && g.id); mix(g && g.teamName); mix(g && g.oppName); mix(g && g.season); mix(g && g.escalao);
  mix(g && g.finished ? 1 : 0); mix(g && g.teste ? 1 : 0);
  for (const e of (g && g.events) || []) {
    mix(e.id); mix(e.t); mix(e.parte); mix(e.equipa); mix(e.numero); mix(e.jogadora); mix(e.cipa);
    mix(e.resultado); mix(e.tipo); mix(e.zona); mix(e.situacao); mix(e.sistemaDefensivo);
    mix(e.gr); mix(e.grAdv); mix(e.contraparteEquipa); mix(e.contraparteNumero); mix(e.contraparteJogadora); mix(e.contraparteCipa); mix(e.contrapartePapel); mix(e.zonaBaliza); mix(e.jogada); mix(e.anulado?1:0); mix(e.reconciliacao);
  }
  for (const [k,v] of Object.entries((g && g.minutesByCipa) || {})) { mix(k); mix(v); }
  for (const team of ["MinhaEquipa","Adversário"]) {
    mix(team);
    for (const k of ((g && g.onCourtByTeam && g.onCourtByTeam[team]) || [])) mix(k);
    for (const [k,v] of Object.entries((g && g.minutesByCourt && g.minutesByCourt[team]) || {})) { mix(k); mix(v); }
  }
  return (h >>> 0).toString(36) + "-" + (((g && g.events) || []).length);
}
export const gamesKey = games => (games || []).map(g => g.id + ":" + hashGame(g)).join("|");

// Agregado serializavel (players.games = array) para cache e worker.
export function aggregateGames(games) {
  games = (games || []).filter(g => !g.teste);
  const teams = {}, players = {}, goalkeepers = {};
  const blankTeam = name => ({ name, games: 0, wins: 0, draws: 0, losses: 0, goals: 0, conceded: 0,
    shots: 0, xg: 0, perdas: 0, roubos: 0, blocosFeitos: 0, blocosSofridos: 0,
    roubosFeitos: 0, roubosSofridos: 0, faltas: 0, seteWon: 0, seteShots: 0, seteGoals: 0,
    excl: 0, paceSimples: 0, paceCompleto: 0 });
  for (const g of games) {
    const sides = [["MinhaEquipa", g.teamName], ["Adversário", g.oppName]];
    const score = { MinhaEquipa: 0, "Adversário": 0 };
    for (const e of g.events || []) if (!e.anulado && e.resultado === "Golo") score[e.equipa]++;
    for (const [side, name] of sides) {
      const t = teams[name] = teams[name] || blankTeam(name); t.games++;
      const other = side === "MinhaEquipa" ? "Adversário" : "MinhaEquipa";
      if (score[side] > score[other]) t.wins++; else if (score[side] < score[other]) t.losses++; else t.draws++;
      t.goals += score[side]; t.conceded += score[other];
    }
    const exclByPlayer = {};
    for (const e of g.events || []) {
      if (e.anulado) continue;
      const teamName = e.equipa === "MinhaEquipa" ? g.teamName : g.oppName;
      const t = teams[teamName]; if (!t) continue;
      if (SHOT_RESULTS.includes(e.resultado)) { t.shots++; t.xg += xgOf(e) || 0;
        if (e.tipo === "7m") { t.seteShots++; if (e.resultado === "Golo") t.seteGoals++; } }
      if (["Perda Bola", "Falha Técnica"].includes(e.resultado)) t.perdas++;
      const pair = pairInfo(e);
      if (pair) {
        const makerTeam = teams[pair.makerTeam === "MinhaEquipa" ? g.teamName : g.oppName];
        const victimTeam = teams[pair.victimTeam === "MinhaEquipa" ? g.teamName : g.oppName];
        if (pair.kind === "bloco") { if(makerTeam)makerTeam.blocosFeitos++; if(victimTeam)victimTeam.blocosSofridos++; }
        else { if(makerTeam)makerTeam.roubosFeitos++; if(victimTeam){victimTeam.roubosSofridos++; victimTeam.roubos++;} }
        if (victimTeam) victimTeam.paceSimples++;
      }
      if (e.resultado === "Falta Sofrida") t.faltas++;
      if (e.resultado === "7m") t.seteWon++;
      if (["Exclusão 2'", "Desqualificação"].includes(e.resultado)) t.excl++;
      if (!pair && (SHOT_RESULTS.includes(e.resultado) || PERDAS.includes(e.resultado))) t.paceSimples++;
      if (!["Time-out", "Exclusão 2'", "Desqualificação"].includes(e.resultado)) t.paceCompleto++;
      if (e.jogadora) {
        const key = e.cipa || (teamName + "|" + e.numero + "|" + e.jogadora);
        const p = players[key] = players[key] || { key, cipa: e.cipa || "", name: e.jogadora, team: teamName,
          numero: e.numero, games: [], events: 0, goals: 0, shots: 0, xg: 0, perdas: 0, faltas: 0, sete: 0, excl: 0, blocosFeitos: 0, blocosSofridos: 0, roubosFeitos: 0, roubosSofridos: 0, pts: 100, ptsDelta: 0, minutesSec: 0 };
        if (!p.games.includes(g.id)) p.games.push(g.id);
        p.team = teamName; p.numero = e.numero; p.name = e.jogadora;
        const exclKey = g.id + "|" + key; exclByPlayer[exclKey] = exclByPlayer[exclKey] || 0;
        p.ptsDelta += pointsOf(e, exclByPlayer[exclKey]);
        if (e.resultado === "Exclusão 2'") { exclByPlayer[exclKey]++; p.excl++; }
        if (e.resultado === "Desqualificação") p.excl++;
        if (e.resultado !== "Time-out") p.events++;
        if (SHOT_RESULTS.includes(e.resultado)) { p.shots++; p.xg += xgOf(e) || 0; if (e.resultado === "Golo") p.goals++; }
        if (PERDAS.includes(e.resultado)) p.perdas++;
        if (e.resultado === "Falta Sofrida") p.faltas++;
        if (e.resultado === "7m") p.sete++;
        if (pair) {
          if (pair.kind === "bloco") p[pair.primaryRole === "fez" ? "blocosFeitos" : "blocosSofridos"]++;
          else p[pair.primaryRole === "fez" ? "roubosFeitos" : "roubosSofridos"]++;
        }
      }
      // Contraparte identificada conta individual sem duplicar o evento:
      // estatistica fez/sofreu, pontos espelhados e envolvimento no indice.
      if (pair && pair.counterpart.identified) {
        const c = pair.counterpart;
        const cTeamName = c.equipa === "MinhaEquipa" ? g.teamName : g.oppName;
        const cKey = c.cipa || (cTeamName + "|" + c.numero + "|" + c.jogadora);
        const cp = players[cKey] = players[cKey] || { key: cKey, cipa: c.cipa || "", name: c.jogadora, team: cTeamName,
          numero: c.numero, games: [], events: 0, goals: 0, shots: 0, xg: 0, perdas: 0, faltas: 0, sete: 0, excl: 0,
          blocosFeitos: 0, blocosSofridos: 0, roubosFeitos: 0, roubosSofridos: 0, pts: 100, ptsDelta: 0, minutesSec: 0 };
        if (!cp.games.includes(g.id)) cp.games.push(g.id);
        cp.team = cTeamName; cp.numero = c.numero; cp.name = c.jogadora;
        cp.events++;
        cp.ptsDelta += pairPoints(pair.kind, pair.counterpartRole);
        if (pair.kind === "bloco") cp[pair.counterpartRole === "fez" ? "blocosFeitos" : "blocosSofridos"]++;
        else {
          cp[pair.counterpartRole === "fez" ? "roubosFeitos" : "roubosSofridos"]++;
          if (pair.counterpartRole === "sofreu") cp.perdas++;
        }
      }
      if (["Golo", "Defesa"].includes(e.resultado)) {
        const grName = e.equipa === "MinhaEquipa" ? e.grAdv : e.gr;
        const grTeam = e.equipa === "MinhaEquipa" ? g.oppName : g.teamName;
        if (grName) {
          const key = grTeam + "|" + grName;
          const gr = goalkeepers[key] = goalkeepers[key] || { name: grName, team: grTeam, faced: 0, saves: 0, conceded: 0, xgFaced: 0 };
          gr.faced++; gr.xgFaced += xgOf(e) || 0;
          if (e.resultado === "Defesa") gr.saves++; else gr.conceded++;
        }
      }
    }
    if (g.minutesByCourt && typeof g.minutesByCourt === "object") {
      for (const [side, teamName] of sides) {
        for (const [key, sec] of Object.entries(g.minutesByCourt[side] || {})) {
          const rosterPlayer = (g.rosters && g.rosters[side] || []).find(pl => String(pl[2] || pl[1]) === String(key));
          const p = Object.values(players).find(x =>
            (rosterPlayer && rosterPlayer[2] && x.cipa === String(rosterPlayer[2])) ||
            (x.team === teamName && (x.cipa === key || x.name === key ||
              (rosterPlayer && x.numero === rosterPlayer[0] && x.name === rosterPlayer[1]))));
          if (p && Number(sec) > 0) p.minutesSec += Number(sec);
        }
      }
    } else {
      for (const [key, sec] of Object.entries(g.minutesByCipa || {})) {
        const p = players[key] || Object.values(players).find(x => x.cipa === key || x.name === key);
        if (p && Number(sec) > 0) p.minutesSec += Number(sec);
      }
    }
  }
  // Etapa 2: rating normalizado. pts passa a ser pontos POR JOGO
  // (100 + delta/jogos); volume fica em ptsDelta, nunca disfarcado.
  for (const p of Object.values(players)) {
    p.gamesCount = p.games.length;
    p.ptsPerGame = 100 + (p.gamesCount ? p.ptsDelta / p.gamesCount : 0);
    p.pts = p.ptsPerGame;
    p.rating = ratingOfPoints(p.ptsPerGame);
    p.minutes = p.minutesSec / 60;
    p.ratingPer10 = p.minutes >= 5 ? ratingOfPoints(100 + p.ptsDelta * 10 / p.minutes) : null;
    p.xgPerShot = p.shots ? p.xg / p.shots : null;
  }
  for (const t of Object.values(teams)) t.xgPerShot = t.shots ? t.xg / t.shots : null;
  return { teams, players, goalkeepers };
}

// Cache derivada: memoria + storage local opcional. Nunca entra no store
// nem sincroniza para a Drive; apagar a cache nao perde dados nenhuns.
export function createAggregateCache(storage, maxEntries) {
  const KEY = "muse_andebol_agg_cache_v3"; // v2: rating normalizado etapa 2
  let mem = {};
  try { if (storage) mem = JSON.parse(storage.getItem(KEY) || "{}") || {}; } catch (e) { mem = {}; }
  const persist = () => { try { if (storage) storage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* cache cheia: segue em memoria */ } };
  return {
    get(games) {
      const key = gamesKey(games);
      const hit = mem[key];
      if (hit && hit.agg) { hit.at = Date.now(); return { agg: hit.agg, cached: true, key }; }
      const agg = aggregateGames(games);
      mem[key] = { agg, at: Date.now() };
      const keys = Object.keys(mem);
      if (keys.length > (maxEntries || 24))
        keys.sort((a, b) => (mem[a].at || 0) - (mem[b].at || 0)).slice(0, keys.length - (maxEntries || 24)).forEach(k => delete mem[k]);
      persist();
      return { agg, cached: false, key };
    },
    clear() { mem = {}; try { if (storage) storage.removeItem(KEY); } catch (e) {} },
    size() { return Object.keys(mem).length; }
  };
}

// Mapas temporais: dimensao bloco|parte|sistema|situacao|tipo. Cada grupo
// traz as duas equipas e o n (remates) visivel; zona sem remates = 0/0.
const DIMENSIONS = {
  bloco: e => { if(e.t==null)return ["sem-tempo","Sem tempo registado"]; const b = Math.min(11, Math.floor((e.t || 0) / 300)); return [String(b), (b * 5) + "-" + (b * 5 + 5) + "'"]; },
  parte: e => e.parte==null?["sem-parte","Parte desconhecida"]:[String(e.parte), e.parte + ".ª parte"],
  sistema: e => e.sistemaDefensivo ? [e.sistemaDefensivo, "Contra " + e.sistemaDefensivo] : ["sem-sistema","Sistema não registado"],
  situacao: e => e.situacao ? [e.situacao, e.situacao] : ["sem-situacao","Situação desconhecida"],
  tipo: e => e.tipo ? [(e.tipo.startsWith("CA")?"CA":e.tipo), (e.tipo.startsWith("CA")?"CA (1ª/2ª/3ª)":e.tipo)] : ["sem-tipo","Tipo não registado"]
};
export const TEMPORAL_DIMENSIONS = Object.freeze(Object.keys(DIMENSIONS));
export function temporalMaps(g, dimension) {
  const fn = DIMENSIONS[dimension] || DIMENSIONS.bloco;
  const groups = new Map();
  const blank = () => ({ shots: 0, goals: 0, xg: 0, perdas: 0, events: 0, zones: {} });
  for (const e of (g && g.events) || []) {
    if (e.anulado) continue;
    const d = fn(e); if (!d) continue;
    if (!groups.has(d[0])) groups.set(d[0], { key: d[0], label: d[1], n: 0,
      MinhaEquipa: blank(), "Adversário": blank() });
    const gr = groups.get(d[0]), side = gr[e.equipa]; if (!side) continue;
    side.events++;
    if (PERDAS.includes(e.resultado)) side.perdas++;
    if (SHOT_RESULTS.includes(e.resultado)) {
      side.shots++; gr.n++; side.xg += xgOf(e) || 0;
      if (e.resultado === "Golo") side.goals++;
      const z = zoneOf(e);
      if (z) { const zz = side.zones[z] = side.zones[z] || { shots: 0, goals: 0 };
        zz.shots++; if (e.resultado === "Golo") zz.goals++; }
    }
  }
  const order = dimension === "bloco" || dimension === "parte"
    ? (a, b) => Number(a.key) - Number(b.key) : (a, b) => b.n - a.n;
  return [...groups.values()].sort(order);
}

// Subfiltros dos mapas temporais (v8.15.0): opcoes de valor por dimensao
// para mostrar UMA fatia de cada vez, sem scroll por todas. Bloco traz os
// 12 blocos 0-5..55-60 e Parte as duas partes, mesmo vazios (n=0 honesto);
// sistema/situacao/tipo so valores presentes. "Todos" soma as fatias.
// Calculo intacto: so organiza os grupos ja calculados por temporalMaps.
const SITUACAO_ORDER = ["Igualdade", "Superioridade", "Inferioridade", "7x6"];
export function temporalFilterOptions(groups, dimension) {
  groups = groups || [];
  const blankSide = () => ({ shots: 0, goals: 0, xg: 0, perdas: 0, events: 0, zones: {} });
  const blankGroup = (key, label) => ({ key, label, n: 0, MinhaEquipa: blankSide(), "Adversário": blankSide() });
  let slices;
  if (dimension === "bloco") {
    const byKey = new Map(groups.map(g => [g.key, g]));
    slices = Array.from({ length: 12 }, (_, b) =>
      byKey.get(String(b)) || blankGroup(String(b), (b * 5) + "-" + (b * 5 + 5) + "'"));
  } else if (dimension === "parte") {
    const byKey = new Map(groups.map(g => [g.key, g]));
    slices = [1, 2].map(p => byKey.get(String(p)) || blankGroup(String(p), p + ".ª parte"));
  } else if (dimension === "situacao") {
    slices = [...groups].sort((a, b) => {
      const ia = SITUACAO_ORDER.indexOf(a.key), ib = SITUACAO_ORDER.indexOf(b.key);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b.n - a.n;
    });
  } else slices = [...groups];
  const todos = blankGroup("__todos", "Todos");
  for (const gr of slices) {
    todos.n += gr.n || 0;
    for (const side of ["MinhaEquipa", "Adversário"]) {
      const t = todos[side], s = gr[side] || blankSide();
      t.shots += s.shots || 0; t.goals += s.goals || 0; t.xg += s.xg || 0;
      t.perdas += s.perdas || 0; t.events += s.events || 0;
      for (const [z, zz] of Object.entries(s.zones || {})) {
        const tz = t.zones[z] = t.zones[z] || { shots: 0, goals: 0 };
        tz.shots += zz.shots || 0; tz.goals += zz.goals || 0;
      }
    }
  }
  return [todos, ...slices];
}
// Valor seleccionado: mantem se ainda valido, senao primeira fatia
// (nunca "Todos" por defeito: o filtro nasce numa fatia concreta).
export function pickTemporalOption(options, selectedKey) {
  options = options || [];
  return options.find(o => o.key === selectedKey)
    || options.find(o => o.key !== "__todos") || options[0] || null;
}

// Replay por eventos: um frame por evento, marcador e xG acumulado das
// duas equipas, momentum = diferenca de golos/xG ate esse evento.
export function replayFrames(g) {
  const evs = [...((g && g.events) || [])].filter(e=>!e.anulado).sort((a, b) =>
    ((a.t==null)-(b.t==null)) || (a.parte || 1) - (b.parte || 1) || (a.t || 0) - (b.t || 0));
  let a = 0, b = 0, xa = 0, xb = 0;
  return evs.map((e, i) => {
    if (e.resultado === "Golo") { if (e.equipa === "MinhaEquipa") a++; else b++; }
    const xg = xgOf(e);
    if (xg != null) { if (e.equipa === "MinhaEquipa") xa += xg; else xb += xg; }
    return { i, id: e.id || "", t: e.t || 0, parte: e.parte || 1, equipa: e.equipa,
      numero: e.numero ?? "", jogadora: e.jogadora || "", resultado: e.resultado,
      tipo: e.tipo || "", zona: e.zona || "", zone: zoneOf(e), situacao: e.situacao || "",
      xg, score: [a, b], xgTotal: [xa, xb], goalDiff: a - b, xgDiff: xa - xb };
  });
}

// Playlists de clips pos-jogo por tema, das duas equipas. Devolve indices
// dos eventos ordenados; o link de video constroi-se na UI com o offset.
export function playlists(g) {
  const evs = [...((g && g.events) || [])].filter(e=>e.t!=null&&!e.anulado)
    .sort((x, y) => (x.parte || 1) - (y.parte || 1) || (x.t || 0) - (y.t || 0));
  const themes = [
    ["golos-pivot-sofridos", "Golos de pivot sofridos", e => e.equipa === "Adversário" && e.resultado === "Golo" && e.tipo === "Pivot"],
    ["golos-pivot-marcados", "Golos de pivot marcados", e => e.equipa === "MinhaEquipa" && e.resultado === "Golo" && e.tipo === "Pivot"],
    ["perdas-superioridade", "Perdas em superioridade", e => e.equipa === "MinhaEquipa" && PERDAS.includes(e.resultado) && e.situacao === "Superioridade"],
    ["perdas-adversario", "Perdas do adversário", e => e.equipa === "Adversário" && PERDAS.includes(e.resultado)],
    ["remates-9m-sofridos", "Remates de 9m sofridos", e => e.equipa === "Adversário" && SHOT_RESULTS.includes(e.resultado) && e.tipo === "9m"],
    ["contra-ataques", "Contra-ataques das duas equipas", e => (e.tipo || "").startsWith("CA") && SHOT_RESULTS.includes(e.resultado)],
    ["sete-metros", "7 metros das duas equipas", e => e.tipo === "7m" && SHOT_RESULTS.includes(e.resultado)],
    ["defesas-gr", "Defesas das guarda-redes", e => e.resultado === "Defesa"],
    ["exclusoes", "Exclusões e desqualificações", e => ["Exclusão 2'", "Desqualificação"].includes(e.resultado)],
    ["golos-sofridos", "Golos sofridos", e => e.equipa === "Adversário" && e.resultado === "Golo"],
    ["golos-marcados", "Golos marcados", e => e.equipa === "MinhaEquipa" && e.resultado === "Golo"]
  ];
  return themes.map(([id, label, pred]) => ({ id, label,
    events: evs.filter(pred).map(e => ({ id: e.id || "", t: e.t || 0, parte: e.parte || 1,
      equipa: e.equipa, numero: e.numero ?? "", jogadora: e.jogadora || "",
      resultado: e.resultado, tipo: e.tipo || "", zona: e.zona || "" })) }))
    .filter(p => p.events.length);
}

// Pacote pesado para worker/fallback: tudo o que a pagina do jogo le.
export function computeGameReading(g) {
  return { hash: hashGame(g), aggregate: aggregateGames([g]),
    temporal: Object.fromEntries(TEMPORAL_DIMENSIONS.map(d => [d, temporalMaps(g, d)])),
    replay: replayFrames(g), playlists: playlists(g) };
}
export const HandballFase4 = Object.freeze({ hashGame, gamesKey, aggregateGames,
  createAggregateCache, temporalMaps, temporalFilterOptions, pickTemporalOption,
  TEMPORAL_DIMENSIONS, replayFrames, playlists,
  computeGameReading, zoneOf, ZONE_LABELS, pointsOf });
