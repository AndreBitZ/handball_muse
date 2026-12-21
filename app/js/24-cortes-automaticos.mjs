// handball_muse modulo 24-cortes-automaticos.mjs - etapas 4-5 pos-jogo.
// Gera cortes PROPOSTOS a partir dos eventos registados e da configuracao
// de video da etapa 3 (YouTube/MP4 local, offsets/calibracao e margens).
// A revisao manual (etapa 5, modulo 25) so acontece depois; regenerar
// nunca pisa confirmado/rejeitado/corrigido a mao. O Mac gera e sincroniza
// apenas metadados; o iPad consulta timestamps e estados.
import { pairInfo, resultLabel, semAcentos, xgOf } from "./01-utils-xg.mjs?v=v8.62.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.62.0";

const TEAMS = ["MinhaEquipa", "Adversário"];
const SHOTS = ["Golo", "Defesa", "Fora / Poste"];
const LOSSES = ["Perda Bola", "Falha Técnica"];
const ADMIN = ["Time-out", "Exclusão 2'", "Desqualificação"];
const TERMINAL = ["Golo", "Perda Bola", "Falha Técnica", "Roubo Sofrido", "Bloco Sofrido"];
const otherTeam = team => team === "MinhaEquipa" ? "Adversário" : "MinhaEquipa";
const hasTime = e => e && e.t != null && Number.isFinite(Number(e.t));
const isAnnulled = e => !!e && (e.anulado || String(e.resultado || "").includes("anulado"));
const isSheets = e => e && (e.fonte === "Sheets" || e.origem === "sheets");
const partOf = e => Number(e && e.parte) === 2 || (!e?.parte && Number(e?.t) >= 1800) ? 2 : 1;
const cleanName = v => semAcentos(String(v || ""));
const fmtClock = sec => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
};
const slug = v => semAcentos(String(v || "")).toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
const teamName = (game, team) => team === "MinhaEquipa"
  ? String(game?.teamName || "A minha equipa") : String(game?.oppName || "Adversário");
const personOf = (numero, nome, cipa) => {
  const person = {
    numero: numero == null || numero === "" || !Number.isFinite(Number(numero)) ? null : Number(numero),
    nome: cleanName(nome),
    cipa: cipa ? String(cipa) : null
  };
  return person.nome || Number.isFinite(person.numero) || person.cipa ? person : null;
};
const eventPerson = e => personOf(e?.numero, e?.jogadora, e?.cipa);
const pairPerson = p => p ? personOf(p.numero, p.jogadora, p.cipa) : null;
const zoneOf = e => {
  if (!e?.tipo) return "";
  if (String(e.tipo).startsWith("CA")) return String(e.tipo);
  return (String(e.tipo) + " " + String(e.zona || "")).trim();
};
const isCounter = e => String(e?.tipo || "").startsWith("CA");
const isSevenShot = e => e?.tipo === "7m" && SHOTS.includes(e?.resultado);
const isPair = e => !!pairInfo(e);
const attackingTeamOf = e => {
  const pair = pairInfo(e);
  return pair ? pair.victimTeam : e?.equipa;
};

function eventKey(e, index) {
  if (e?.id) return slug(e.id);
  return slug([partOf(e), Math.round(Number(e?.t) || 0), e?.equipa, e?.resultado,
    e?.numero ?? "", index].join("-"));
}

function resolveRosterPerson(game, team, raw) {
  const value = String(raw || "").trim();
  if (!value) return null;
  const leading = value.match(/^(\d{1,3})\s+(.+)$/);
  const numero = leading ? Number(leading[1]) : null;
  const nome = cleanName(leading ? leading[2] : value);
  const rows = (game?.rosters?.[team] || []).filter(Array.isArray)
    .map(row => personOf(row[0], row[1], row[2])).filter(Boolean);
  const exact = rows.find(person =>
    (numero === null || person.numero === numero) &&
    cleanName(person.nome).toLowerCase() === nome.toLowerCase());
  if (exact) return exact;
  const byNumber = numero === null ? [] :
    rows.filter(person => person.numero === numero);
  if (byNumber.length === 1) return byNumber[0];
  return personOf(numero, nome, null);
}
function rosterIndex(game) {
  const out = {};
  TEAMS.forEach(team => {
    out[team] = new Map();
    (game?.rosters?.[team] || []).forEach(row => {
      if (!Array.isArray(row)) return;
      const person = personOf(row[0], row[1], row[2]);
      if (!person) return;
      [row[2], row[1], cleanName(row[1])].filter(Boolean)
        .forEach(key => out[team].set(String(key), person));
    });
  });
  return out;
}
function sevenAt(game, rosters, team, gameSecond) {
  const stints = (Array.isArray(game?.lineupStints) ? game.lineupStints : [])
    .filter(s => s && s.equipa === team && Array.isArray(s.jogadoras));
  const stint = stints.find(s => gameSecond >= Number(s.inicio || 0) &&
    (s.fim == null || gameSecond < Number(s.fim))) ||
    [...stints].reverse().find(s => gameSecond === Number(s.fim) &&
      Number(s.fim) > Number(s.inicio || 0));
  if (!stint) return [];
  const seen = new Set(), out = [];
  stint.jogadoras.forEach(key => {
    const person = rosters[team].get(String(key)) ||
      (/^\d+$/.test(String(key)) ? personOf(null, "", key) : personOf(null, key, null));
    if (!person) return;
    const id = person.cipa || (person.numero + "|" + person.nome);
    if (seen.has(id)) return;
    seen.add(id); out.push(person);
  });
  return out.slice(0, 7);
}
function sevenContext(game, rosters, attackingTeam, gameSecond) {
  const defendingTeam = otherTeam(attackingTeam);
  const seven = sevenAt(game, rosters, attackingTeam, gameSecond);
  const sevenDefesa = sevenAt(game, rosters, defendingTeam, gameSecond);
  return {
    seven, sevenDefesa,
    sevenCoverage: seven.length === 7 && sevenDefesa.length === 7 ? "exacto"
      : seven.length || sevenDefesa.length ? "parcial" : "sem-cobertura"
  };
}

function sortedEvents(game) {
  return (game?.events || []).map((e, index) => ({ e, index }))
    .filter(x => x.e && TEAMS.includes(x.e.equipa))
    .sort((a, b) => {
      const at = hasTime(a.e), bt = hasTime(b.e);
      if (at !== bt) return at ? -1 : 1;
      if (!at) return a.index - b.index;
      return partOf(a.e) - partOf(b.e) || Number(a.e.t) - Number(b.e.t) || a.index - b.index;
    });
}

// Posses derivadas com as mesmas regras da leitura estatistica: admin nao
// cria posse, 7m ganho+exclusao+remate e uma posse, bloco/roubo fecha a
// posse da vitima e falta sofrida continua o ataque. O inicio real da
// posse nao foi registado; a janela nasce do primeiro evento conhecido.
function buildPossessions(game, ordered) {
  const possessions = [];
  let current = null;
  const open = x => {
    current = {
      id: "posse-" + eventKey(x.e, x.index),
      equipa: attackingTeamOf(x.e), parte: partOf(x.e),
      events: [], adminEvents: [], terminal: false, pendingSeven: false,
      reboundUnknown: false, closedBy: null
    };
  };
  const close = reason => {
    if (!current) return;
    current.closedBy = reason;
    possessions.push(current);
    current = null;
  };
  ordered.forEach(x => {
    const e = x.e;
    if (isAnnulled(e) || !hasTime(e)) return;
    const parte = partOf(e);
    if (ADMIN.includes(e.resultado)) {
      if (current && parte === current.parte && e.resultado !== "Time-out")
        current.adminEvents.push(x);
      return;
    }
    const equipa = attackingTeamOf(e);
    if (current && parte !== current.parte) close("fim-parte");
    if (current && equipa !== current.equipa) close("mudanca-equipa");
    if (!current) open(x);
    const prev = current.events[current.events.length - 1]?.e;
    if (prev && SHOTS.includes(prev.resultado) && prev.resultado !== "Golo" &&
        !current.pendingSeven) current.reboundUnknown = true;
    current.events.push(x);
    if (e.resultado === "7m") { current.pendingSeven = true; return; }
    if (current.pendingSeven && isSevenShot(e)) {
      current.pendingSeven = false; current.terminal = true; close("remate-7m"); return;
    }
    if (TERMINAL.includes(e.resultado) || pairInfo(e)?.primaryRole === "fez") {
      current.terminal = true; close("desfecho-terminal");
    }
  });
  close("fim-registo");
  return possessions.filter(p => p.events.length);
}

function possessionOutcome(p) {
  const last = p.events[p.events.length - 1]?.e;
  if (!last) return "Sem desfecho registado";
  const pair = pairInfo(last);
  if (pair) return pair.kind === "bloco" ? "Bloco sofrido" : "Roubo sofrido";
  if (last.resultado === "Golo") return "Golo";
  if (last.resultado === "Defesa") return "Remate defendido";
  if (last.resultado === "Fora / Poste") return "Remate fora/poste";
  if (last.resultado === "7m") return "7m ganho sem remate registado";
  if (LOSSES.includes(last.resultado)) return resultLabel(last.resultado);
  if (p.closedBy === "mudanca-equipa") return "Mudança de equipa sem desfecho terminal";
  if (p.closedBy === "fim-parte") return "Fim da parte sem desfecho terminal";
  return "Sem desfecho terminal registado";
}

function confidenceFor(events, sevenCoverage, terminal = true) {
  if (!events.length || events.some(x => isSheets(x.e))) return "baixa";
  const identified = events.some(x => eventPerson(x.e));
  const situation = events.some(x => x.e.situacao);
  if (terminal && identified && situation && sevenCoverage === "exacto") return "alta";
  if (identified || situation) return "media";
  return "baixa";
}

function baseClip(game, metadata, rosters, spec) {
  const first = spec.events[0].e;
  const last = spec.events[spec.events.length - 1].e;
  const main = spec.mainEvent || last;
  const firstWindow = HandballPostgameSync.eventVideoWindow(metadata, first);
  const lastWindow = HandballPostgameSync.eventVideoWindow(metadata, last);
  const mainWindow = HandballPostgameSync.eventVideoWindow(metadata, main);
  if (!firstWindow || !lastWindow || !mainWindow) return null;
  const attackingTeam = spec.team || attackingTeamOf(main);
  const defendingTeam = spec.defendingTeam === undefined
    ? otherTeam(attackingTeam) : spec.defendingTeam;
  const seven = sevenContext(game, rosters, attackingTeam, Number(main.t));
  const shots = spec.events.map(x => x.e).filter(e => SHOTS.includes(e.resultado));
  const xgValues = shots.map(xgOf).filter(v => v != null);
  const clip = {
    id: spec.id,
    gameId: game.id,
    eventId: main.id || null,
    eventIds: [...spec.events, ...(spec.extraEvents || [])].map(x => x.e.id).filter(Boolean),
    possessionId: spec.possessionId || null,
    kind: spec.kind,
    categories: [...new Set(spec.categories)],
    part: partOf(main),
    gameStartSeconds: Math.round(Number(first.t)),
    gameEndSeconds: Math.round(Number(last.t)),
    eventGameSecond: Math.round(Number(main.t)),
    videoEventSecond: mainWindow.eventSecond,
    startSeconds: firstWindow.startSeconds,
    endSeconds: Math.max(firstWindow.startSeconds, lastWindow.endSeconds),
    marginBefore: firstWindow.before,
    marginAfter: lastWindow.after,
    marginCategory: mainWindow.category,
    label: spec.label,
    team: attackingTeam,
    teamName: teamName(game, attackingTeam),
    defendingTeam: defendingTeam || "",
    defendingTeamName: defendingTeam ? teamName(game, defendingTeam) : "",
    athlete: spec.athlete === undefined ? eventPerson(main) : spec.athlete,
    athleteTeam: spec.athleteTeam || attackingTeam,
    counterpart: spec.counterpart || null,
    counterpartTeam: spec.counterpartTeam ||
      (spec.counterpart ? defendingTeam : ""),
    result: main.resultado || "",
    outcome: spec.outcome || resultLabel(main.resultado || ""),
    type: main.tipo || "",
    zone: zoneOf(main),
    goalZone: main.zonaBaliza || "",
    situation: main.situacao || "",
    system: main.sistemaDefensivo || "",
    xg: spec.xg === undefined
      ? (xgValues.length ? xgValues.reduce((n, v) => n + v, 0) : null) : spec.xg,
    xgShots: xgValues.length,
    shotEventIds: spec.events.map(x => x.e)
      .filter(e => SHOTS.includes(e.resultado) && xgOf(e) != null)
      .map(e => e.id).filter(Boolean),
    ...seven,
    confidence: spec.confidence || confidenceFor(spec.events, seven.sevenCoverage, spec.terminal !== false),
    source: "automatico-eventos",
    status: "proposto",
    generatedAt: spec.generatedAt,
    updatedAt: spec.generatedAt,
    updatedByRole: "postgame"
  };
  return HandballPostgameSync.normalizeAutomaticClip(clip, game.id);
}

function athleteText(person) {
  return person ? ((person.numero ?? "") + " " + (person.nome || "")).trim() : "por identificar";
}

export function generateAutomaticClips(game, metadata, options = {}) {
  const generatedAt = options.generatedAt || new Date().toISOString();
  const meta = HandballPostgameSync.normalizePostgameMetadata({
    version: 1, deletedGames: {}, games: { [game?.id || "jogo"]: metadata || {} }
  }).games[game?.id || "jogo"];
  const ordered = sortedEvents(game || {});
  const timed = ordered.filter(x => hasTime(x.e) && !isAnnulled(x.e));
  const rosters = rosterIndex(game || {});
  const possessions = buildPossessions(game || {}, ordered);
  const possessionByEvent = new Map();
  possessions.forEach(p => p.events.forEach(x => possessionByEvent.set(x.index, p.id)));
  const clips = [];
  const warnings = [];
  if (!game?.finished) warnings.push("Jogo ainda nao terminado: cortes gerados apenas dos eventos ja registados.");
  if (game?.teste) warnings.push("Jogo TESTE: cortes nao contam para estatisticas nem listas reais.");
  if (!meta.videoUrl && !meta.localMp4)
    warnings.push("Sem YouTube nem referencia MP4: timestamps ficam guardados, mas ainda nao abrem video.");
  if (!meta.calibrationPoints.length)
    warnings.push("Sem calibracao por lances conhecidos: timestamps dependem apenas dos offsets manuais.");

  possessions.forEach((p, i) => {
    const first = p.events[0].e, last = p.events[p.events.length - 1].e;
    const outcome = possessionOutcome(p);
    const categories = ["posses", "ataques", "defesas"];
    const situations = [...new Set([...p.events, ...p.adminEvents].map(x => x.e.situacao).filter(Boolean))];
    if (situations.some(s => s !== "Igualdade")) categories.push("situacoes");
    const clip = baseClip(game, meta, rosters, {
      id: "auto-" + p.id,
      kind: "posse", categories, events: p.events, extraEvents: p.adminEvents, mainEvent: last,
      possessionId: p.id, team: p.equipa, outcome,
      counterpart: pairInfo(last) ? pairPerson(pairInfo(last).maker) : null,
      label: "Posse " + (i + 1) + " · " + teamName(game, p.equipa) + " ataca · " +
        teamName(game, otherTeam(p.equipa)) + " defende · " + outcome,
      terminal: p.terminal && !p.reboundUnknown,
      confidence: p.reboundUnknown || !p.terminal ? "baixa" : undefined,
      generatedAt
    });
    if (clip) clips.push(clip);
  });

  // Sequencias 7m: ganho + exclusao eventual + remate, um so corte.
  const consumed = new Set();
  timed.forEach((x, pos) => {
    const e = x.e;
    if (e.resultado !== "7m" || consumed.has(x.index)) return;
    const sequence = [x];
    let shot = null;
    for (let j = pos + 1; j < Math.min(timed.length, pos + 5); j++) {
      const y = timed[j];
      if (partOf(y.e) !== partOf(e) || Number(y.e.t) - Number(e.t) > 180) break;
      if (["Exclusão 2'", "Desqualificação"].includes(y.e.resultado)) {
        sequence.push(y); continue;
      }
      if (y.e.equipa === e.equipa && isSevenShot(y.e)) {
        sequence.push(y); shot = y;
      }
      break;
    }
    sequence.forEach(y => consumed.add(y.index));
    const main = shot?.e || e;
    const categories = ["seteMetros"];
    if (sequence.some(y => ["Exclusão 2'", "Desqualificação"].includes(y.e.resultado)))
      categories.push("exclusoes");
    if (main.resultado === "Golo") categories.push("golos");
    if (main.situacao && main.situacao !== "Igualdade") categories.push("situacoes");
    const clip = baseClip(game, meta, rosters, {
      id: "auto-7m-" + eventKey(e, x.index),
      kind: "sequencia", categories, events: sequence, mainEvent: main,
      possessionId: possessionByEvent.get(x.index) || null, team: e.equipa,
      outcome: shot ? "7m · " + resultLabel(main.resultado) : "7m ganho sem remate registado",
      label: fmtClock(e.t) + " · 7m " + teamName(game, e.equipa) + " · " +
        athleteText(eventPerson(main)) + " · " + (shot ? resultLabel(main.resultado) : "sem remate registado"),
      generatedAt
    });
    if (clip) clips.push(clip);
  });

  timed.forEach(x => {
    const e = x.e;
    if (consumed.has(x.index)) return;
    const pair = pairInfo(e);
    const categories = [];
    let athlete = eventPerson(e), counterpart = null;
    let athleteTeam = null, counterpartTeam = null;
    let team = attackingTeamOf(e), defendingTeam = otherTeam(team);
    let outcome = resultLabel(e.resultado || "");
    if (e.resultado === "Golo") categories.push("golos");
    if (LOSSES.includes(e.resultado)) categories.push("perdas");
    if (pair) {
      categories.push(pair.kind === "roubo" ? "roubos" : "blocos", "defesas");
      athlete = pairPerson(pair.maker);
      counterpart = pairPerson(pair.victim);
      team = pair.victimTeam;
      defendingTeam = pair.makerTeam;
      athleteTeam = pair.makerTeam;
      counterpartTeam = pair.victimTeam;
      outcome = pair.kind === "roubo" ? "Roubo feito" : "Bloco feito";
    }
    if (e.resultado === "Defesa") {
      categories.push("defesas");
      const grName = team === "MinhaEquipa" ? e.grAdv : e.gr;
      counterpart = resolveRosterPerson(game, defendingTeam, grName);
      athleteTeam = team;
      counterpartTeam = defendingTeam;
      outcome = "Defesa da GR";
    }
    if (isCounter(e) && SHOTS.includes(e.resultado)) categories.push("contraAtaques");
    if (isSevenShot(e)) categories.push("seteMetros");
    if (["Exclusão 2'", "Desqualificação"].includes(e.resultado)) {
      categories.push("exclusoes");
      team = e.equipa;
      defendingTeam = "";
      if (e.situacao && e.situacao !== "Igualdade") categories.push("situacoes");
    }
    if (!categories.length) return;
    const clip = baseClip(game, meta, rosters, {
      id: "auto-evento-" + eventKey(e, x.index),
      kind: "evento", categories, events: [x], mainEvent: e,
      possessionId: possessionByEvent.get(x.index) || null,
      team, defendingTeam, athlete, athleteTeam, counterpart,
      counterpartTeam, outcome,
      label: fmtClock(e.t) + " · " + outcome + " · " +
        teamName(game, athleteTeam || team) + " · " + athleteText(athlete) +
        (counterpart ? " · contra " + athleteText(counterpart) : "") +
        (zoneOf(e) ? " · " + zoneOf(e) : ""),
      generatedAt
    });
    if (clip) clips.push(clip);
  });

  const byId = {};
  clips.forEach(clip => { if (clip) byId[clip.id] = clip; });
  const list = Object.values(byId).sort((a, b) =>
    a.startSeconds - b.startSeconds || a.id.localeCompare(b.id));
  const byCategory = {};
  HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.forEach(c => {
    byCategory[c.key] = list.filter(clip => clip.categories.includes(c.key)).length;
  });
  return {
    clips: list,
    summary: {
      total: list.length,
      possessions: list.filter(c => c.kind === "posse").length,
      events: list.filter(c => c.kind === "evento").length,
      sequences: list.filter(c => c.kind === "sequencia").length,
      byCategory,
      skippedNoTime: ordered.filter(x => !hasTime(x.e) && !isAnnulled(x.e)).length,
      skippedAnnulled: ordered.filter(x => isAnnulled(x.e)).length,
      sevenExact: list.filter(c => c.sevenCoverage === "exacto").length,
      sevenPartial: list.filter(c => c.sevenCoverage === "parcial").length,
      sevenMissing: list.filter(c => c.sevenCoverage === "sem-cobertura").length,
      generatedAt
    },
    warnings
  };
}

const comparableClip = clip => {
  const copy = { ...clip };
  delete copy.generatedAt; delete copy.updatedAt;
  return JSON.stringify(copy);
};

// Regenerar nao ressuscita apagados nem pisa confirmado/rejeitado/corrigido
// a mao (mesmo que tenha voltado a proposto). Cortes
// automaticos propostos que deixaram de nascer dos eventos sao removidos;
// cortes manuais/futuros fora do gerador ficam intactos.
export function mergeGeneratedClips(existingClips, deletedClips, generatedClips) {
  const existing = existingClips || {};
  const deleted = deletedClips || {};
  const generated = new Map((generatedClips || []).map(c => [c.id, c]));
  const out = {};
  let added = 0, updated = 0, unchanged = 0, preservedReviewed = 0, skippedDeleted = 0;
  const isProtected = clip => clip.status !== "proposto" ||
    clip.manualCorrection === true || !!clip.reviewedAt;
  Object.values(existing).forEach(clip => {
    if (!clip?.id || deleted[clip.id]) return;
    if (isProtected(clip)) {
      out[clip.id] = clip;
      if (generated.has(clip.id)) preservedReviewed++;
      return;
    }
    if (clip.source !== "automatico-eventos") out[clip.id] = clip;
  });
  generated.forEach((clip, id) => {
    if (deleted[id]) { skippedDeleted++; return; }
    if (out[id] && isProtected(out[id])) return;
    const prev = existing[id];
    if (!prev) { out[id] = clip; added++; return; }
    if (comparableClip(prev) === comparableClip(clip)) {
      out[id] = prev; unchanged++; return;
    }
    out[id] = clip; updated++;
  });
  return {
    clips: out,
    summary: { added, updated, unchanged, preservedReviewed, skippedDeleted,
      total: Object.keys(out).length }
  };
}

export function automaticClipSummary(clips) {
  const list = Object.values(clips || {});
  const byCategory = {};
  HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.forEach(c => {
    byCategory[c.key] = list.filter(clip => (clip.categories || []).includes(c.key)).length;
  });
  return {
    total: list.length,
    proposed: list.filter(c => c.status === "proposto").length,
    confirmed: list.filter(c => c.status === "confirmado").length,
    rejected: list.filter(c => c.status === "rejeitado").length,
    corrected: list.filter(c => c.manualCorrection).length,
    byCategory
  };
}

export const HandballAutomaticClips = Object.freeze({
  generateAutomaticClips, mergeGeneratedClips, automaticClipSummary
});
