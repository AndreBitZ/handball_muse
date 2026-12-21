// handball_muse modulo 24-cortes-automaticos.mjs - etapas 4-5 pos-jogo.
// Gera cortes PROPOSTOS a partir dos eventos registados e da configuracao
// de video da etapa 3 (YouTube/MP4 local, offsets/calibracao e margens).
// A revisao manual (etapa 5, modulo 25) so acontece depois; regenerar
// nunca pisa confirmado/rejeitado/corrigido a mao. O Mac gera e sincroniza
// apenas metadados; o iPad consulta timestamps e estados.
import { pairInfo, resultLabel, semAcentos, xgOf } from "./01-utils-xg.mjs?v=v8.65.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.65.0";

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

// Prioridade 5: identidade estavel independente do indice. Com id registado
// usa-se o id; sem id, fingerprint do conteudo do evento (parte, tempo,
// equipa, resultado, tipo/zona, atleta, situacao, sistema, contraparte).
// Inserir/apagar OUTROS eventos nao muda a chave; eventos identicos em tudo
// desempatam por ocorrencia entre si (unico caso ambiguo por natureza).
function eventFingerprint(e) {
  if (e?.id) return slug(e.id);
  const raw = [partOf(e), Math.round(Number(e?.t) || 0), e?.equipa || "",
    e?.resultado || "", e?.tipo || "", e?.zona || "", e?.zonaBaliza || "",
    e?.numero ?? "", cleanName(e?.jogadora || ""), e?.cipa || "",
    e?.situacao || "", e?.sistemaDefensivo || "",
    e?.contraparteNumero ?? "", cleanName(e?.contraparteJogadora || ""),
    e?.contraparteCipa || "", e?.gr || "", e?.grAdv || ""].join("|");
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return slug([partOf(e), Math.round(Number(e?.t) || 0), e?.equipa,
    e?.resultado, e?.numero ?? ""].join("-")) + "-" + hash.toString(36);
}
function eventKey(e, index, occurrence = 0) {
  const base = eventFingerprint(e);
  return occurrence > 0 ? base + "-x" + (occurrence + 1) : base;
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
  const ordered = (game?.events || []).map((e, index) => ({ e, index }))
    .filter(x => x.e && TEAMS.includes(x.e.equipa))
    .sort((a, b) => {
      const at = hasTime(a.e), bt = hasTime(b.e);
      if (at !== bt) return at ? -1 : 1;
      if (!at) return a.index - b.index;
      return partOf(a.e) - partOf(b.e) || Number(a.e.t) - Number(b.e.t) || a.index - b.index;
    });
  const seen = new Map();
  ordered.forEach(x => {
    const base = eventFingerprint(x.e);
    const occurrence = seen.get(base) || 0;
    seen.set(base, occurrence + 1);
    x.key = eventKey(x.e, x.index, occurrence);
  });
  return ordered;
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
      id: "posse-" + x.key,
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
  // Ancora no evento de desfecho: inserir evento no inicio da posse nao
  // muda a identidade; mudar o desfecho muda e o revisto fica obsoleto.
  possessions.forEach(p => {
    const last = p.events[p.events.length - 1];
    if (last) p.id = "posse-" + last.key;
  });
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

const CONFIDENCE_RANK = { baixa: 0, media: 1, alta: 2 };
const capConfidence = (level, cap) =>
  CONFIDENCE_RANK[level] <= CONFIDENCE_RANK[cap] ? level : cap;
// Prioridade 5: confianca inclui qualidade da calibracao/offset da parte.
// Sem calibracao nunca e alta; 1 ponto nao mede erro; erro grande ou
// calibracao nao aplicada aos offsets baixa a confianca com motivo visivel.
function calibrationFor(metadata, part) {
  const summary = HandballPostgameSync.calibrationSummary(metadata?.calibrationPoints);
  const byPart = summary.byPart[part] || { points: 0, offset: null, maxErrorSeconds: null, meanErrorSeconds: null };
  const offsetSeconds = Math.max(0, Math.round(Number(metadata?.videoOffsets?.[part]) || 0));
  const delta = byPart.offset == null ? null : Math.abs(offsetSeconds - byPart.offset);
  return {
    part, points: byPart.points,
    maxErrorSeconds: byPart.maxErrorSeconds,
    meanErrorSeconds: byPart.meanErrorSeconds,
    offsetSeconds,
    calibrationOffsetSeconds: byPart.offset,
    offsetDeltaSeconds: delta,
    offsetApplied: delta !== null && delta <= 1
  };
}
function confidenceFor(events, sevenCoverage, terminal = true, calibration = null, override = null) {
  const reasons = [];
  let level;
  if (!events.length || events.some(x => isSheets(x.e))) {
    level = "baixa";
    reasons.push(events.length ? "tempo Sheets de 5 min, sem precisão de segundo" : "sem eventos");
  } else {
    const identified = events.some(x => eventPerson(x.e));
    const situation = events.some(x => x.e.situacao);
    if (terminal && identified && situation && sevenCoverage === "exacto") level = "alta";
    else if (identified || situation) level = "media";
    else level = "baixa";
    if (!terminal) reasons.push("posse sem desfecho terminal registado");
    if (!identified) reasons.push("atleta por identificar");
    if (!situation) reasons.push("situação numérica por registar");
    if (sevenCoverage !== "exacto")
      reasons.push(sevenCoverage === "parcial" ? "sete parcial" : "sete sem cobertura");
  }
  if (override) {
    level = capConfidence(level, override);
    reasons.push("ressalto/desfecho incerto");
  }
  if (calibration) {
    if (!calibration.points) {
      if (!calibration.offsetSeconds) {
        level = capConfidence(level, "baixa");
        reasons.push("offset da parte por definir e sem calibração");
      } else {
        level = capConfidence(level, "media");
        reasons.push("sem calibração por lances conhecidos nesta parte");
      }
    } else if (calibration.points === 1) {
      level = capConfidence(level, calibration.offsetApplied ? "media" : "baixa");
      reasons.push(calibration.offsetApplied
        ? "calibração com 1 ponto, erro não medido"
        : "calibração não aplicada ao offset da parte");
    } else if (calibration.maxErrorSeconds > 5) {
      level = capConfidence(level, "baixa");
      reasons.push("calibração com erro máx. " + calibration.maxErrorSeconds + "s");
      if (!calibration.offsetApplied)
        reasons.push("offset difere " + calibration.offsetDeltaSeconds + "s da calibração");
    } else if (!calibration.offsetApplied) {
      level = capConfidence(level, calibration.offsetDeltaSeconds > 3 ? "baixa" : "media");
      reasons.push("offset difere " + calibration.offsetDeltaSeconds + "s da calibração");
    } else if (calibration.maxErrorSeconds > 2) {
      level = capConfidence(level, "media");
      reasons.push("calibração com erro máx. " + calibration.maxErrorSeconds + "s");
    } else {
      reasons.push("calibração " + calibration.points + " pontos, erro máx. " +
        calibration.maxErrorSeconds + "s");
    }
  }
  return { level, reasons: [...new Set(reasons)] };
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
  const calibration = calibrationFor(metadata, partOf(main));
  const confidence = confidenceFor(spec.events, seven.sevenCoverage,
    spec.terminal !== false, calibration, spec.confidence || null);
  const anchorKey = spec.anchorKey || spec.events[spec.events.length - 1].key ||
    eventFingerprint(main);
  const shots = spec.events.map(x => x.e).filter(e => SHOTS.includes(e.resultado));
  const xgValues = shots.map(xgOf).filter(v => v != null);
  const clip = {
    id: spec.id,
    gameId: game.id,
    eventId: main.id || null,
    eventIds: [...spec.events, ...(spec.extraEvents || [])].map(x => x.e.id).filter(Boolean),
    possessionId: spec.possessionId || null,
    sourceKey: spec.kind + ":" + anchorKey,
    sourceEventKeys: [...spec.events, ...(spec.extraEvents || [])]
      .map(x => x.key || eventFingerprint(x.e)),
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
    marginBeforeCategory: firstWindow.category,
    marginAfterCategory: lastWindow.category,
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
    confidence: confidence.level,
    confidenceReasons: confidence.reasons,
    calibration,
    source: "automatico-eventos",
    status: "proposto",
    generatedAt: spec.generatedAt,
    updatedAt: spec.generatedAt,
    updatedByRole: "postgame"
  };
  clip.sourceSnapshot = {
    startSeconds: clip.startSeconds, endSeconds: clip.endSeconds,
    videoEventSecond: clip.videoEventSecond,
    eventGameSecond: clip.eventGameSecond,
    gameStartSeconds: clip.gameStartSeconds,
    gameEndSeconds: clip.gameEndSeconds,
    offsetSeconds: calibration.offsetSeconds,
    eventIds: clip.eventIds, team: clip.team,
    defendingTeam: clip.defendingTeam, athlete: clip.athlete,
    athleteTeam: clip.athleteTeam, counterpart: clip.counterpart,
    counterpartTeam: clip.counterpartTeam, result: clip.result,
    outcome: clip.outcome, type: clip.type, zone: clip.zone,
    goalZone: clip.goalZone, situation: clip.situation, system: clip.system,
    categories: clip.categories, marginBefore: clip.marginBefore,
    marginAfter: clip.marginAfter,
    marginBeforeCategory: clip.marginBeforeCategory,
    marginAfterCategory: clip.marginAfterCategory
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
      anchorKey: p.events[p.events.length - 1].key,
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
      id: "auto-7m-" + x.key,
      anchorKey: x.key,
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
      id: "auto-evento-" + x.key,
      anchorKey: x.key,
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
  // Prioridade 5: corte revisto legado (id antigo dependente de indice)
  // casa com o gerado novo por sourceKey ou eventos+tipo; nao duplica.
  const protectedExisting = Object.values(existing)
    .filter(c => c?.id && !deleted[c.id] && isProtected(c));
  const aliasOf = clip => protectedExisting.find(c => c.id !== clip.id &&
    ((clip.sourceKey && c.sourceKey === clip.sourceKey) ||
     (c.kind === clip.kind && (c.eventIds || []).length &&
      (c.eventIds || []).some(id => (clip.eventIds || []).includes(id)) &&
      (!c.eventId || !clip.eventId || c.eventId === clip.eventId ||
       (c.eventIds || []).includes(clip.eventId)))));
  generated.forEach((clip, id) => {
    if (deleted[id]) { skippedDeleted++; return; }
    if (out[id] && isProtected(out[id])) return;
    const alias = aliasOf(clip);
    if (alias && out[alias.id]) { preservedReviewed++; return; }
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


// Prioridade 5: saude dos cortes guardados face aos eventos/configuracao
// actuais. Revisto nunca e apagado nem pisado; fica VISIVEL como obsoleto
// (evento/offset/calibracao/margem mudou) ou orfao (evento apagado ou o
// corte ja nao nasce dos eventos), com motivos, para o Andre decidir.
const personKeyOf = person => person
  ? (person.cipa || ((person.numero ?? "") + "|" + (person.nome || ""))) : "";
const sameSet = (a, b) => {
  const x = [...new Set(a || [])].sort(), y = [...new Set(b || [])].sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
};
export function clipHealth(game, metadata, clips, generatedClips) {
  const generated = generatedClips ||
    generateAutomaticClips(game, metadata).clips;
  const currentEventIds = new Set((game?.events || []).map(e => e?.id).filter(Boolean));
  const byId = new Map(generated.map(c => [c.id, c]));
  const bySource = new Map(generated.filter(c => c.sourceKey)
    .map(c => [c.sourceKey, c]));
  const matchOf = clip => {
    if (byId.has(clip.id)) return byId.get(clip.id);
    if (clip.sourceKey && bySource.has(clip.sourceKey))
      return bySource.get(clip.sourceKey);
    let best = null, bestScore = 0;
    generated.forEach(candidate => {
      if (candidate.kind !== clip.kind) return;
      const overlap = (clip.eventIds || [])
        .filter(id => (candidate.eventIds || []).includes(id)).length;
      const score = overlap * 2 +
        (clip.eventId && candidate.eventId === clip.eventId ? 3 : 0);
      if (overlap && score > bestScore) { best = candidate; bestScore = score; }
    });
    return best;
  };
  const byClipId = {};
  const summary = { total: 0, current: 0, stale: 0, orphan: 0,
    reviewedStale: 0, reviewedOrphan: 0 };
  Object.values(clips || {}).forEach(clip => {
    if (!clip?.id) return;
    summary.total++;
    const reviewed = clip.status !== "proposto" ||
      clip.manualCorrection === true || !!clip.reviewedAt;
    const reasons = [];
    const match = matchOf(clip);
    const missing = (clip.eventIds || []).filter(id => !currentEventIds.has(id));
    if ((clip.eventIds || []).length && missing.length === clip.eventIds.length)
      reasons.push("evento(s) apagado(s) do registo");
    else if (missing.length)
      reasons.push(missing.length + " evento(s) do corte apagado(s)");
    let state;
    if (!match) {
      state = "orfao";
      if (!reasons.length)
        reasons.push("já não nasce dos eventos actuais");
    } else {
      const snap = clip.sourceSnapshot || null;
      const baseStart = snap ? snap.startSeconds : clip.originalStartSeconds;
      const baseEnd = snap ? snap.endSeconds : clip.originalEndSeconds;
      if (baseStart != null && baseEnd != null &&
          (match.startSeconds !== baseStart || match.endSeconds !== baseEnd))
        reasons.push("janela automática mudou (offset, calibração, margens ou tempo do evento)");
      if (snap) {
        const fields = [["eventGameSecond", "tempo do evento"],
          ["result", "resultado"], ["type", "tipo"], ["zone", "zona"],
          ["situation", "situação"], ["system", "sistema"],
          ["team", "equipa"], ["defendingTeam", "equipa defensora"],
          ["outcome", "desfecho"]];
        fields.forEach(([field, label]) => {
          if (String(snap[field] ?? "") !== String(match[field] ?? ""))
            reasons.push(label + " alterado no registo");
        });
        if (!sameSet(snap.categories, match.categories))
          reasons.push("categorias automáticas mudaram");
        if (!sameSet(snap.eventIds, match.eventIds))
          reasons.push("eventos da posse/sequência mudaram");
        if (personKeyOf(snap.athlete) !== personKeyOf(match.athlete))
          reasons.push("atleta do evento alterada");
        if (snap.offsetSeconds != null && match.calibration &&
            snap.offsetSeconds !== match.calibration.offsetSeconds)
          reasons.push("offset da parte mudou de " + snap.offsetSeconds +
            "s para " + match.calibration.offsetSeconds + "s");
      } else if (reviewed && baseStart == null) {
        reasons.push("sem snapshot original (legado): confirmar janela");
      }
      state = reasons.length ? "obsoleto" : "actual";
    }
    byClipId[clip.id] = { state, reviewed, reasons: [...new Set(reasons)],
      matchedClipId: match ? match.id : null };
    if (state === "actual") summary.current++;
    else if (state === "obsoleto") {
      summary.stale++; if (reviewed) summary.reviewedStale++;
    } else {
      summary.orphan++; if (reviewed) summary.reviewedOrphan++;
    }
  });
  return { byId: byClipId, summary };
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
  generateAutomaticClips, mergeGeneratedClips, automaticClipSummary, clipHealth
});
