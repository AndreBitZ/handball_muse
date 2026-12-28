// handball_muse 15-fase5-core.mjs - Fase 5 estrutural (puro, sem DOM/Drive).
// Contrato de tracking posicional pos-jogo, validacao, leitura e porta POC.
// NAO faz tracking automatico nem identidade automatica: so aceita tracking
// externo ja produzido e mostra cobertura/confianca/erro. Identidade e
// opcional e nunca inventada: sem confianca de identidade suficiente, o
// numero/CIPA nao sao tratados como identidade verificada.
export const TRACKING_SCHEMA = "handball_muse_tracking";
export const TRACKING_SCHEMA_VERSION = 2;
export const TRACKING_SCHEMA_VERSIONS = Object.freeze([1, 2]);
export const ATTACHMENT_SCHEMA = "handball_muse_anexo_jogo";
export const COURT = Object.freeze({ lengthM: 40, widthM: 20 });
export const TEAMS = Object.freeze(["MinhaEquipa", "Adversário"]);
export const IDENTITY_MIN_CONFIDENCE = 0.8;

// Porta POC: criterios quantitativos contra marcacao manual. Tracking
// automatico so entra se TODOS passarem em video real (camara fixa elevada).
export const POC_CRITERIA = Object.freeze({
  minSampleFrames: 300,        // frames manuais dentro da zona visivel, 2+ periodos/lados
  minTemporalCoverage: 0.8,    // tempo de jogo com frame calibrado (pan nao penaliza campo nao visto)
  minCoverage: 0.8,            // alias legado = cobertura temporal
  minVisibleDetectionRate: 0.9,// detectadas / marcadas manualmente DENTRO da zona visivel
  minDetectionRate: 0.9,       // alias legado
  minCalibratedFrameRate: 0.9, // frames com calibracao/visibleArea valida
  maxMedianErrorM: 0.5,
  maxP90ErrorM: 1.0,
  maxVisibleAreaErrorM: 1.0,   // erro medio da fronteira da zona visivel vs manual
  minIdentityRate: 0.95,
  maxIdentitySwapsPer10Min: 1
});
export function evaluatePoc(m) {
  m = m || {};
  const temporal = m.temporalCoverage ?? m.coverage;
  const detection = m.visibleDetectionRate ?? m.detectionRate;
  const checks = [
    ["amostra zona visivel", (m.sampleFrames || 0) >= POC_CRITERIA.minSampleFrames, m.sampleFrames, ">=" + POC_CRITERIA.minSampleFrames + " frames manuais na zona visivel"],
    ["cobertura temporal", (temporal || 0) >= POC_CRITERIA.minTemporalCoverage, temporal, ">=" + POC_CRITERIA.minTemporalCoverage],
    ["deteccao zona visivel", (detection || 0) >= POC_CRITERIA.minVisibleDetectionRate, detection, ">=" + POC_CRITERIA.minVisibleDetectionRate],
    ["frames calibrados", (m.calibratedFrameRate ?? 1) >= POC_CRITERIA.minCalibratedFrameRate, m.calibratedFrameRate ?? null, ">=" + POC_CRITERIA.minCalibratedFrameRate],
    ["erro mediano", m.medianErrorM != null && m.medianErrorM <= POC_CRITERIA.maxMedianErrorM, m.medianErrorM, "<=" + POC_CRITERIA.maxMedianErrorM + " m"],
    ["erro p90", m.p90ErrorM != null && m.p90ErrorM <= POC_CRITERIA.maxP90ErrorM, m.p90ErrorM, "<=" + POC_CRITERIA.maxP90ErrorM + " m"]
  ];
  if (m.visibleAreaErrorM != null) checks.push(["fronteira zona visivel", m.visibleAreaErrorM <= POC_CRITERIA.maxVisibleAreaErrorM, m.visibleAreaErrorM, "<=" + POC_CRITERIA.maxVisibleAreaErrorM + " m"]);
  if (m.namedIdentity) {
    checks.push(["identidade", (m.identityRate || 0) >= POC_CRITERIA.minIdentityRate, m.identityRate, ">=" + POC_CRITERIA.minIdentityRate]);
    checks.push(["trocas identidade", m.identitySwapsPer10Min != null && m.identitySwapsPer10Min <= POC_CRITERIA.maxIdentitySwapsPer10Min, m.identitySwapsPer10Min, "<=" + POC_CRITERIA.maxIdentitySwapsPer10Min + "/10min"]);
  }
  const failed = checks.filter(c => !c[1]).map(c => c[0]);
  return { pass: failed.length === 0, failed, scope: "zona visivel (camara segue a bola; campo inteiro nao exigido)",
    checks: checks.map(c => ({ name: c[0], ok: !!c[1], value: c[2] ?? null, criterion: c[3] })),
    decision: failed.length === 0
      ? (m.namedIdentity ? "tracking parcial com identidade pode entrar" : "tracking parcial anonimo por equipa pode entrar")
      : "tracking automatico nao entra; fase 5 fica anexos + importacao" };
}

const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const clamp01 = v => Math.max(0, Math.min(1, v));
export function pointInPolygon(x, y, poly) {
  if (!Array.isArray(poly) || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function polygonAreaM2(poly) {
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    a += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y);
  return Math.abs(a / 2);
}
const FULL_COURT = () => [{x:0,y:0},{x:40,y:0},{x:40,y:20},{x:0,y:20}];
function normalizeVisibleArea(raw, legacyFull) {
  let poly = null;
  if (raw && Array.isArray(raw.polygon)) poly = raw.polygon.map(p => ({ x: num(p && p.x), y: num(p && p.y) }))
    .filter(p => p.x != null && p.y != null && p.x >= -2 && p.x <= 42 && p.y >= -2 && p.y <= 22)
    .map(p => ({ x: Math.max(0, Math.min(40, p.x)), y: Math.max(0, Math.min(20, p.y)) }));
  if ((!poly || poly.length < 3) && raw && num(raw.xMin) != null && num(raw.xMax) != null) {
    const x0 = Math.max(0, raw.xMin), x1 = Math.min(40, raw.xMax);
    const y0 = Math.max(0, num(raw.yMin) ?? 0), y1 = Math.min(20, num(raw.yMax) ?? 20);
    if (x1 > x0 && y1 > y0) poly = [{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
  }
  if (!poly || poly.length < 3) { if (!legacyFull) return null; poly = FULL_COURT(); }
  const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
  const area = polygonAreaM2(poly), cx = xs.reduce((a,b)=>a+b,0)/xs.length;
  return { polygon: poly, xMin: Math.min(...xs), xMax: Math.max(...xs),
    yMin: Math.min(...ys), yMax: Math.max(...ys), areaM2: area,
    coverageCourt: clamp01(area / (COURT.lengthM * COURT.widthM)),
    side: cx < 17 ? "esquerdo" : cx > 23 ? "direito" : "centro",
    confidence: raw && raw.confidence != null ? clamp01(raw.confidence) : null,
    calibration: raw && raw.calibration ? String(raw.calibration) : (legacyFull ? "legado v1: area nao declarada" : null),
    legacyFullCourtAssumed: !!legacyFull && !(raw && (raw.polygon || raw.xMin != null)) };
}

// Valida e normaliza tracking externo. Erros recusam; avisos ficam visiveis.
// Coordenadas: x 0..40 m (comprimento), y 0..20 m (largura), origem num
// canto do campo declarada no contrato. t = segundos do relogio do jogo
// (total, como nos eventos), parte 1|2.
export function validateTracking(input, game) {
  const errors = [], warnings = [];
  if (!input || typeof input !== "object") return { ok: false, errors: ["tracking nao e um objecto JSON"], warnings, tracking: null };
  // Aceita tambem o envelope de anexo da Drive.
  const src = input.schema === ATTACHMENT_SCHEMA && input.tracking ? input.tracking : input;
  if (src.schema !== TRACKING_SCHEMA) errors.push("schema esperado: " + TRACKING_SCHEMA);
  if (!TRACKING_SCHEMA_VERSIONS.includes(src.schemaVersion))
    errors.push("schemaVersion nao suportada: " + src.schemaVersion + " (suportadas " + TRACKING_SCHEMA_VERSIONS.join(",") + ")");
  if (game && src.gameId && src.gameId !== game.id)
    errors.push("gameId do tracking (" + src.gameId + ") nao e o deste jogo (" + game.id + ")");
  if (!Array.isArray(src.frames) || !src.frames.length) errors.push("frames em falta ou vazios");
  if (errors.length) return { ok: false, errors, warnings, tracking: null };

  let droppedPlayers = 0, droppedFrames = 0, identityStripped = 0, outsideVisible = 0, uncalibratedFrames = 0;
  const frames = [];
  for (const f of src.frames) {
    const t = num(f && f.t);
    if (t == null || t < 0 || !Array.isArray(f.players)) { droppedFrames++; continue; }
    const visibleArea = normalizeVisibleArea(f.visibleArea, src.schemaVersion === 1);
    if (!visibleArea) { droppedFrames++; uncalibratedFrames++; continue; }
    const players = [];
    for (const p of f.players) {
      const x = num(p && p.x), y = num(p && p.y);
      if (!TEAMS.includes(p && p.team) || x == null || y == null ||
          x < 0 || x > COURT.lengthM || y < 0 || y > COURT.widthM) { droppedPlayers++; continue; }
      if (!pointInPolygon(x, y, visibleArea.polygon)) { outsideVisible++; continue; }
      const confidence = p.confidence == null ? null : clamp01(p.confidence);
      const out = { team: p.team, x, y, confidence };
      if (p.trackId != null) out.trackId = String(p.trackId);
      // Identidade opcional, nunca inventada nem assumida sem confianca.
      const idConf = p.identityConfidence == null ? null : clamp01(p.identityConfidence);
      if (p.numero != null || p.cipa != null) {
        if (idConf != null && idConf >= IDENTITY_MIN_CONFIDENCE) {
          if (p.numero != null && num(p.numero) != null) out.numero = num(p.numero);
          if (p.cipa != null) out.cipa = String(p.cipa);
          out.identityConfidence = idConf; out.identityVerified = true;
        } else { identityStripped++; out.identityVerified = false; }
      }
      players.push(out);
    }
    if (!players.length) { droppedFrames++; continue; }
    frames.push({ t, parte: f.parte === 2 ? 2 : 1, players, visibleArea,
      coverage: f.coverage == null ? visibleArea.coverageCourt : clamp01(f.coverage),
      confidence: f.confidence == null ? visibleArea.confidence : clamp01(f.confidence),
      calibration: f.calibration ? String(f.calibration) : visibleArea.calibration });
  }
  if (!frames.length) return { ok: false, errors: ["nenhum frame valido apos validacao"], warnings, tracking: null };
  frames.sort((a, b) => a.t - b.t);
  if (droppedFrames) warnings.push(droppedFrames + " frame(s) descartados na validacao");
  if (droppedPlayers) warnings.push(droppedPlayers + " posicao(oes) descartadas (equipa/coordenadas invalidas)");
  if (identityStripped) warnings.push(identityStripped + " identidade(s) sem confianca suficiente: tratadas como anonimas");
  if (outsideVisible) warnings.push(outsideVisible + " posicao(oes) fora da zona visivel descartadas (sem extrapolacao)");
  if (uncalibratedFrames) warnings.push(uncalibratedFrames + " frame(s) sem visibleArea/calibracao descartados");
  if (src.schemaVersion === 1) warnings.push("contrato v1 sem zona visivel: area assumida legado, nao prova de campo inteiro");
  const q = src.quality || {};
  const tracking = {
    schema: TRACKING_SCHEMA, schemaVersion: TRACKING_SCHEMA_VERSION, sourceSchemaVersion: src.schemaVersion,
    camera: { mode: String((src.camera && src.camera.mode) || (src.schemaVersion === 2 ? "segue-bola-pan-zoom" : "nao-declarado")),
      scope: "zona visivel apenas; fora do enquadramento nao e observado" },
    gameId: src.gameId || (game && game.id) || null,
    source: String(src.source || "externo"),
    createdAt: src.createdAt || null,
    coordinateSystem: { x: "0-40m comprimento", y: "0-20m largura",
      origin: String((src.coordinateSystem && src.coordinateSystem.origin) || "canto do campo (declarar no POC)") },
    clock: { offsetSeconds: num(src.clock && src.clock.offsetSeconds) || 0,
      note: "t em segundos do relogio do jogo; offset aplicado na leitura" },
    quality: {
      detectionRate: q.detectionRate == null ? null : clamp01(q.detectionRate),
      positionErrorM: num(q.positionErrorM),
      identityRate: q.identityRate == null ? null : clamp01(q.identityRate),
      temporalCoverage: q.temporalCoverage == null ? (q.coverage == null ? null : clamp01(q.coverage)) : clamp01(q.temporalCoverage),
      visibleDetectionRate: q.visibleDetectionRate == null ? (q.detectionRate == null ? null : clamp01(q.detectionRate)) : clamp01(q.visibleDetectionRate),
      meanVisibleCourtCoverage: q.meanVisibleCourtCoverage == null ? null : clamp01(q.meanVisibleCourtCoverage),
      calibratedFrameRate: q.calibratedFrameRate == null ? null : clamp01(q.calibratedFrameRate)
    },
    frames
  };
  return { ok: true, errors, warnings, tracking };
}

export function summarizeTracking(tracking, game) {
  if (!tracking || !tracking.frames || !tracking.frames.length)
    return { hasTracking: false };
  const frames = tracking.frames;
  const duration = frames[frames.length - 1].t - frames[0].t;
  const gameDuration = game && game.events && game.events.length
    ? Math.max(...game.events.map(e => e.t || 0)) : null;
  let confSum = 0, confN = 0, idN = 0, posN = 0, visSum = 0, visN = 0;
  const sides = { esquerdo: 0, centro: 0, direito: 0 };
  const perTeam = { MinhaEquipa: 0, "Adversário": 0 };
  for (const f of frames) { if (f.visibleArea) { visSum += f.visibleArea.coverageCourt; visN++; sides[f.visibleArea.side]++; }
    for (const p of f.players) {
    posN++; perTeam[p.team]++;
    if (p.confidence != null) { confSum += p.confidence; confN++; }
    if (p.identityVerified) idN++;
  } }
  return {
    hasTracking: true, frames: frames.length,
    firstT: frames[0].t, lastT: frames[frames.length - 1].t, durationS: duration,
    coverage: gameDuration ? clamp01(duration / gameDuration) : null,
    temporalCoverage: (tracking.quality && tracking.quality.temporalCoverage) ??
      (gameDuration ? clamp01(duration / gameDuration) : null),
    meanVisibleCourtCoverage: visN ? visSum / visN : null,
    visibleAreaFrames: visN, visibleSides: sides,
    scope: "zona visivel apenas",
    positions: posN,
    avgPlayersPerFrame: { MinhaEquipa: perTeam.MinhaEquipa / frames.length,
      "Adversário": perTeam["Adversário"] / frames.length },
    meanConfidence: confN ? confSum / confN : null,
    confidenceCoverage: posN ? confN / posN : 0,
    identityCoverage: posN ? idN / posN : 0,
    quality: tracking.quality || {},
    source: tracking.source
  };
}

export function heatmap(tracking, team, cols = 8, rows = 4) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
  const observedFrames = Array.from({ length: rows }, () => Array(cols).fill(0));
  let total = 0;
  for (const f of (tracking && tracking.frames) || []) {
    if (f.visibleArea) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = (c + .5) / cols * COURT.lengthM, cy = (r + .5) / rows * COURT.widthM;
      if (pointInPolygon(cx, cy, f.visibleArea.polygon)) observedFrames[r][c]++;
    }
    for (const p of f.players) {
      if (p.team !== team) continue;
      const c = Math.min(cols - 1, Math.floor(p.x / COURT.lengthM * cols));
      const r = Math.min(rows - 1, Math.floor(p.y / COURT.widthM * rows));
      grid[r][c]++; total++;
    }
  }
  const frames = ((tracking && tracking.frames) || []).length;
  return { grid, observedFrames, observedShare: observedFrames.map(row => row.map(v => frames ? v / frames : 0)),
    total, cols, rows, scope: "so celulas observadas; cinzento = nao observado, nao zero" };
}

const centroid = ps => ps.length
  ? { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length }
  : null;

// Forma da equipa: centroide, largura (y), profundidade (x) e compacidade.
// Sem direccao de ataque declarada nao se inventa "altura da linha".
export function teamShape(tracking, team) {
  let n = 0, cx = 0, cy = 0, width = 0, depth = 0, compact = 0;
  for (const f of (tracking && tracking.frames) || []) {
    const ps = f.players.filter(p => p.team === team);
    if (ps.length < 2) continue;
    const c = centroid(ps);
    n++; cx += c.x; cy += c.y;
    width += Math.max(...ps.map(p => p.y)) - Math.min(...ps.map(p => p.y));
    depth += Math.max(...ps.map(p => p.x)) - Math.min(...ps.map(p => p.x));
    compact += ps.reduce((s, p) => s + Math.hypot(p.x - c.x, p.y - c.y), 0) / ps.length;
  }
  if (!n) return { frames: 0 };
  return { frames: n, sampleFrames: n, scope: "zona visivel; forma parcial se jogadoras fora do enquadramento", centroid: { x: cx / n, y: cy / n },
    widthM: width / n, depthM: depth / n, compactnessM: compact / n };
}

// Transicao: velocidade do centroide da equipa entre frames consecutivos.
export function transition(tracking, team) {
  const frames = (tracking && tracking.frames) || [];
  let n = 0, sum = 0, max = 0, fast = 0;
  for (let i = 1; i < frames.length; i++) {
    const dt = frames[i].t - frames[i - 1].t;
    if (dt <= 0 || dt > 10) continue;
    const a = centroid(frames[i - 1].players.filter(p => p.team === team));
    const b = centroid(frames[i].players.filter(p => p.team === team));
    if (!a || !b) continue;
    const v = Math.hypot(b.x - a.x, b.y - a.y) / dt;
    n++; sum += v; max = Math.max(max, v); if (v >= 2) fast++;
  }
  return n ? { intervals: n, sampleIntervals: n, scope: "zona visivel; centroide parcial", meanCentroidSpeedMs: sum / n, maxCentroidSpeedMs: max,
    fastShare: fast / n } : { intervals: 0 };
}

const SHOT_RESULTS = ["Golo", "Defesa", "Fora/Poste"];
// Contexto do remate: frame mais proximo (<=2s, com offset), distancia da
// rematadora (identidade verificada por numero, senao posicao mais proxima
// da equipa, assinalado) a defensora mais proxima.
export function shotContext(tracking, game) {
  const frames = (tracking && tracking.frames) || [];
  const offset = (tracking && tracking.clock && tracking.clock.offsetSeconds) || 0;
  const shots = ((game && game.events) || []).filter(e => SHOT_RESULTS.includes(e.resultado));
  const rows = [];
  for (const e of shots) {
    let best = null, bestDt = Infinity;
    for (const f of frames) {
      const dt = Math.abs((f.t + offset) - (e.t || 0));
      if (dt < bestDt) { bestDt = dt; best = f; }
    }
    if (!best || bestDt > 2) { rows.push({ eventId: e.id || null, matched: false }); continue; }
    const mine = best.players.filter(p => p.team === e.equipa);
    const opp = best.players.filter(p => p.team !== e.equipa);
    const identified = mine.find(p => p.identityVerified && p.numero === e.numero);
    const shooter = identified || null;
    let nearestDefenderM = null;
    if (shooter && opp.length)
      nearestDefenderM = Math.min(...opp.map(p => Math.hypot(p.x - shooter.x, p.y - shooter.y)));
    rows.push({ eventId: e.id || null, matched: true, observed: true, dtS: bestDt,
      visibleSide: best.visibleArea ? best.visibleArea.side : null,
      visibleCourtCoverage: best.visibleArea ? best.visibleArea.coverageCourt : null,
      shooterIdentified: !!identified, nearestDefenderM,
      team: e.equipa, resultado: e.resultado, t: e.t, parte: e.parte || 1,
      numero: e.numero ?? null, jogadora: e.jogadora || "" });
  }
  const matched = rows.filter(r => r.matched);
  const withDist = matched.filter(r => r.nearestDefenderM != null);
  return { shots: shots.length, matched: matched.length,
    coverage: shots.length ? matched.length / shots.length : 0,
    observedCoverage: shots.length ? matched.length / shots.length : 0,
    scope: "remates com frame na zona visivel; defensora fora do enquadramento nao conta",
    identified: matched.filter(r => r.shooterIdentified).length,
    meanNearestDefenderM: withDist.length
      ? withDist.reduce((s, r) => s + r.nearestDefenderM, 0) / withDist.length : null,
    rows };
}

export function positionalReplay(tracking, maxFrames = 600) {
  const frames = (tracking && tracking.frames) || [];
  if (frames.length <= maxFrames) return frames;
  const step = Math.ceil(frames.length / maxFrames);
  return frames.filter((_, i) => i % step === 0);
}

// Referencia pequena que vive no jogo (sincroniza na base normal). O
// tracking completo NUNCA entra na base: vive no anexo separado por jogo.
export function attachmentRef(game, tracking, checksum, sizeBytes) {
  const s = summarizeTracking(tracking, game);
  return { kind: "tracking", schemaVersion: TRACKING_SCHEMA_VERSION,
    fileName: attachmentFileName(game, checksum),
    checksum: checksum || null, sizeBytes: sizeBytes || null,
    frames: s.frames || 0, coverage: s.coverage, temporalCoverage: s.temporalCoverage,
    meanVisibleCourtCoverage: s.meanVisibleCourtCoverage, visibleSides: s.visibleSides,
    meanConfidence: s.meanConfidence, identityCoverage: s.identityCoverage,
    positionErrorM: (tracking.quality && tracking.quality.positionErrorM) ?? null,
    source: tracking.source, updatedAt: new Date().toISOString() };
}
export function attachmentFileName(game, checksum) {
  const slug = String((game && game.id) || "jogo").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "-");
  const tag = checksum ? String(checksum).slice(0, 12) : "sem-checksum";
  return "anexo_tracking_" + slug + "_" + tag + ".json";
}
export function buildAttachment(game, tracking, checksum) {
  const content = JSON.stringify({ schema: ATTACHMENT_SCHEMA, schemaVersion: 1,
    gameId: game && game.id, kind: "tracking",
    createdAt: new Date().toISOString(), tracking });
  return { fileName: attachmentFileName(game, checksum), content,
    sizeBytes: new Blob([content]).size ?? content.length };
}

export const HandballFase5 = Object.freeze({ TRACKING_SCHEMA, TRACKING_SCHEMA_VERSION,
  ATTACHMENT_SCHEMA, COURT, TEAMS, IDENTITY_MIN_CONFIDENCE, POC_CRITERIA, evaluatePoc,
  TRACKING_SCHEMA_VERSIONS, pointInPolygon, polygonAreaM2,
  validateTracking, summarizeTracking, heatmap, teamShape, transition, shotContext,
  positionalReplay, attachmentRef, attachmentFileName, buildAttachment });
