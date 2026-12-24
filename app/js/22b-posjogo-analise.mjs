// handball_muse dominio pos-jogo: 22b-posjogo-analise.mjs (bloco C, extraido de 22-posjogo-sync.mjs sem mudar comportamento).
// Analise local, POC Nvidia e tracking anonimo: normalizacao/fusao puras.
import { NvidiaAdapter } from "./00e-adaptadores.mjs?v=v8.100.0";
import { cleanSecond, cleanTeam, cleanText, cleanToken, isObj, iso, mergeUnknown, numOrNull, withUnknown } from "./22a-posjogo-base.mjs?v=v8.100.0";

const cleanRatio = v => {
  const n = numOrNull(v);
  return n === null ? null : Math.max(0, Math.min(1, Math.round(n * 1000) / 1000));
};
const cleanSigned = (v, max=3600) => {
  const n = numOrNull(v);
  return n === null ? null : Math.max(-max, Math.min(max, Math.round(n * 10) / 10));
};
function normalizeScoreboardRoi(raw) {
  if (!isObj(raw)) return null;
  const x = cleanRatio(raw.x), y = cleanRatio(raw.y);
  const width = cleanRatio(raw.width), height = cleanRatio(raw.height);
  if (x === null || y === null || !width || !height) return null;
  if (x + width > 1 || y + height > 1 || width < 0.03 || height < 0.03) return null;
  return withUnknown(raw, { x, y, width, height });
}
export function normalizeLocalAnalysisSettings(raw) {
  const src = isObj(raw) ? raw : {};
  const interval = numOrNull(src.sampleIntervalSeconds);
  const radius = numOrNull(src.searchRadiusSeconds);
  return withUnknown(src, {
    scope: cleanToken(src.scope, "ativos"),
    sampleIntervalSeconds: interval === null ? 1 : Math.max(0.1, Math.min(60, interval)),
    searchRadiusSeconds: radius === null ? 12
      : Math.max(4, Math.min(30, Math.round(radius))),
    useMotion: src.useMotion !== false,
    useAudio: src.useAudio !== false,
    useScoreboard: src.useScoreboard === true,
    scoreboardRoi: normalizeScoreboardRoi(src.scoreboardRoi),
    updatedAt: iso(src.updatedAt)
  });
}
function normalizeAnalysisMeasurement(raw) {
  if (!isObj(raw)) return null;
  const fields = ["confirmed", "evaluated", "withSuggestion", "baselineWithinTolerance",
    "suggestedWithinTolerance", "correctionsAvoided", "regressions", "improved", "worsened",
    "excludedProvenance"];
  const out = {};
  fields.forEach(field => { out[field] = cleanSecond(raw[field]) || 0; });
  ["baselineMeanAbsStart", "baselineMeanAbsEnd", "baselineMeanAbsTotal",
    "suggestedMeanAbsStart", "suggestedMeanAbsEnd", "suggestedMeanAbsTotal",
    "meanImprovementSeconds"].forEach(field => {
      out[field] = field === "meanImprovementSeconds"
        ? cleanSigned(raw[field], 120) : cleanSigned(raw[field], 120) === null
          ? null : Math.abs(cleanSigned(raw[field], 120));
    });
  out.toleranceSeconds = Math.max(0, Math.min(10,
    Math.round(numOrNull(raw.toleranceSeconds) ?? 1)));
  // Prioridade 8: a medicao declara exactamente os cortes medidos; sem
  // isto nao ha prova de que Nvidia e local foram comparados no mesmo
  // conjunto. IDs de corte nao sao dados pessoais.
  out.clipIds = [...new Set((Array.isArray(raw.clipIds) ? raw.clipIds : [])
    .map(id => cleanText(id, 100)).filter(Boolean))].sort().slice(0, 500);
  return withUnknown(raw, out);
}
export function normalizeAnalysisEvaluations(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : Object.values(isObj(raw) ? raw : {}))
    .forEach(item => {
      if (!isObj(item) || !item.clipId) return;
      const suggestedStart = cleanSecond(item.suggestedStartSeconds);
      const suggestedEnd = cleanSecond(item.suggestedEndSeconds);
      if (suggestedStart === null || suggestedEnd === null ||
          suggestedEnd <= suggestedStart) return;
      const evaluation = withUnknown(item, {
        clipId: cleanText(item.clipId, 100),
        status: cleanToken(item.status, "proposto"),
        currentStartSeconds: cleanSecond(item.currentStartSeconds),
        currentEndSeconds: cleanSecond(item.currentEndSeconds),
        suggestedStartSeconds: suggestedStart,
        suggestedEndSeconds: suggestedEnd,
        changed: item.changed === true,
        score: cleanRatio(item.score)
      });
      byId[evaluation.clipId] = evaluation;
    });
  return Object.values(byId)
    .sort((a, b) => a.clipId.localeCompare(b.clipId)).slice(0, 500);
}
export function normalizeLocalAnalysisRun(raw) {
  if (!isObj(raw) || !raw.id) return null;
  return withUnknown(raw, {
    id: cleanText(raw.id, 80),
    status: cleanToken(raw.status, "concluido"),
    scope: cleanToken(raw.scope, "ativos"),
    clipsAnalyzed: cleanSecond(raw.clipsAnalyzed) || 0,
    clipsSkipped: cleanSecond(raw.clipsSkipped) || 0,
    audioWindows: cleanSecond(raw.audioWindows) || 0,
    audioWindowSeconds: cleanSecond(raw.audioWindowSeconds) || 0,
    samples: cleanSecond(raw.samples) || 0,
    motionSamples: cleanSecond(raw.motionSamples) || 0,
    audioSamples: cleanSecond(raw.audioSamples) || 0,
    scoreboardSamples: cleanSecond(raw.scoreboardSamples) || 0,
    failedSamples: cleanSecond(raw.failedSamples) || 0,
    stoppages: cleanSecond(raw.stoppages) || 0,
    motionBoundaries: cleanSecond(raw.motionBoundaries) || 0,
    buzzerCandidates: cleanSecond(raw.buzzerCandidates) || 0,
    scoreboardChanges: cleanSecond(raw.scoreboardChanges) || 0,
    suggestions: cleanSecond(raw.suggestions) || 0,
    processingSeconds: cleanSigned(raw.processingSeconds, 86400) === null
      ? null : Math.abs(cleanSigned(raw.processingSeconds, 86400)),
    measurement: normalizeAnalysisMeasurement(raw.measurement),
    // Avaliacoes (so janelas por corte) permitem recomputar a medicao
    // local exactamente no conjunto comparado com a Nvidia.
    evaluations: normalizeAnalysisEvaluations(raw.evaluations),
    warnings: [...new Set((Array.isArray(raw.warnings) ? raw.warnings : [])
      .map(w => cleanText(w, 220)).filter(Boolean))].slice(0, 20),
    error: cleanText(raw.error, 220),
    startedAt: iso(raw.startedAt),
    finishedAt: iso(raw.finishedAt),
    updatedAt: iso(raw.updatedAt) || iso(raw.finishedAt) || iso(raw.startedAt),
    deviceRole: cleanToken(raw.deviceRole) || null
  });
}
export function normalizeLocalAnalysisRuns(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : []).forEach(item => {
    const run = normalizeLocalAnalysisRun(item);
    if (!run) return;
    const prev = byId[run.id];
    if (!prev || String(run.updatedAt || "") >= String(prev.updatedAt || ""))
      byId[run.id] = run;
  });
  return Object.values(byId)
    .sort((a, b) => String(a.finishedAt || a.startedAt || "")
      .localeCompare(String(b.finishedAt || b.startedAt || "")) || a.id.localeCompare(b.id))
    .slice(-100);
}
const ANALYSIS_EVIDENCE_KINDS = ["movimento", "paragem", "buzina", "marcador", "audio", "nvidia"];
export function normalizeLocalAnalysisSuggestion(raw) {
  if (!isObj(raw) || !raw.clipId) return null;
  const suggestedStart = cleanSecond(raw.suggestedStartSeconds);
  const suggestedEnd = cleanSecond(raw.suggestedEndSeconds);
  if (suggestedStart === null || suggestedEnd === null || suggestedEnd <= suggestedStart)
    return null;
  const evidence = (Array.isArray(raw.evidence) ? raw.evidence : [])
    .filter(isObj).slice(0, 12).map(item => withUnknown(item, {
      kind: cleanToken(item.kind, "movimento"),
      side: cleanToken(item.side, "inicio"),
      second: cleanSecond(item.second),
      strength: cleanRatio(item.strength),
      label: cleanText(item.label, 140)
    })).filter(item => item.second !== null);
  return withUnknown(raw, {
    clipId: cleanText(raw.clipId, 100),
    runId: cleanText(raw.runId, 80),
    status: cleanToken(raw.status, "proposta"),
    currentStartSeconds: cleanSecond(raw.currentStartSeconds),
    currentEndSeconds: cleanSecond(raw.currentEndSeconds),
    suggestedStartSeconds: suggestedStart,
    suggestedEndSeconds: suggestedEnd,
    deltaStartSeconds: cleanSigned(raw.deltaStartSeconds, 120),
    deltaEndSeconds: cleanSigned(raw.deltaEndSeconds, 120),
    confidence: cleanToken(raw.confidence, "baixa"),
    score: cleanRatio(raw.score),
    evidence,
    reason: cleanText(raw.reason, 260),
    createdAt: iso(raw.createdAt),
    updatedAt: iso(raw.updatedAt) || iso(raw.createdAt),
    appliedAt: iso(raw.appliedAt)
  });
}
export function normalizeLocalAnalysisSuggestions(raw) {
  const out = {};
  (Array.isArray(raw) ? raw : Object.values(isObj(raw) ? raw : {})).forEach(item => {
    const suggestion = normalizeLocalAnalysisSuggestion(item);
    if (!suggestion) return;
    const prev = out[suggestion.clipId];
    if (!prev || String(suggestion.updatedAt || "") >= String(prev.updatedAt || ""))
      out[suggestion.clipId] = suggestion;
  });
  return Object.fromEntries(Object.entries(out)
    .sort((a, b) => String(b[1].updatedAt || "").localeCompare(String(a[1].updatedAt || "")))
    .slice(0, 500));
}
export function normalizeLocalAnalysis(raw) {
  const src = isObj(raw) ? raw : {};
  return withUnknown(src, {
    settings: normalizeLocalAnalysisSettings(src.settings),
    runs: normalizeLocalAnalysisRuns(src.runs),
    suggestions: normalizeLocalAnalysisSuggestions(src.suggestions),
    updatedAt: iso(src.updatedAt)
  });
}
export function mergeLocalAnalysis(local, remote) {
  const a = normalizeLocalAnalysis(local), b = normalizeLocalAnalysis(remote);
  const newerSettings = String(b.settings.updatedAt || "") >
      String(a.settings.updatedAt || "") ||
    (String(b.settings.updatedAt || "") === String(a.settings.updatedAt || "") &&
      JSON.stringify(b.settings).length > JSON.stringify(a.settings).length)
    ? b.settings : a.settings;
  return mergeUnknown(
    String(b.updatedAt || "") > String(a.updatedAt || "") ? a : b,
    String(b.updatedAt || "") > String(a.updatedAt || "") ? b : a, {
    settings: newerSettings,
    runs: normalizeLocalAnalysisRuns([...a.runs, ...b.runs]),
    suggestions: normalizeLocalAnalysisSuggestions([
      ...Object.values(a.suggestions), ...Object.values(b.suggestions)]),
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null
  });
}

// Etapa 9: POC Nvidia. Guardam-se definicoes (modelo,
// limites, preco opcional), execucoes e sugestoes como metadados. A
// chave/frames/MP4 nunca sincronizam.
export function normalizeNvidiaPocSettings(raw) {
  const src = isObj(raw) ? raw : {};
  const model = cleanText(src.model, 120);
  const maxClips = numOrNull(src.maxClips);
  const price = numOrNull(src.pricePerMillionTokensEur);
  return withUnknown(src, {
    model: /^[A-Za-z0-9._\/-]+$/.test(model) && !model.includes("llama-3.2-11b")
      ? model : NvidiaAdapter.defaultModel,
    maxClips: maxClips === null ? 6
      : Math.max(1, Math.min(12, Math.round(maxClips))),
    pricePerMillionTokensEur: price === null || price <= 0 ? null
      : Math.min(10000, Math.round(price * 100) / 100),
    updatedAt: iso(src.updatedAt)
  });
}
export function normalizeNvidiaPocRun(raw) {
  if (!isObj(raw) || !raw.id) return null;
  const nonNeg = v => Math.abs(cleanSigned(v, 100000000) || 0);
  return withUnknown(raw, {
    id: cleanText(raw.id, 80),
    status: cleanToken(raw.status, "concluido"),
    model: cleanText(raw.model, 120),
    clipsAnalyzed: cleanSecond(raw.clipsAnalyzed) || 0,
    requests: cleanSecond(raw.requests) || 0,
    framesSent: cleanSecond(raw.framesSent) || 0,
    bytesSent: nonNeg(raw.bytesSent),
    promptTokens: nonNeg(raw.promptTokens),
    completionTokens: nonNeg(raw.completionTokens),
    totalTokens: nonNeg(raw.totalTokens),
    estimatedCostEur: numOrNull(raw.estimatedCostEur) === null ||
      numOrNull(raw.estimatedCostEur) < 0 ? null
      : Math.round(numOrNull(raw.estimatedCostEur) * 10000) / 10000,
    suggestions: cleanSecond(raw.suggestions) || 0,
    failures: cleanSecond(raw.failures) || 0,
    processingSeconds: cleanSigned(raw.processingSeconds, 86400) === null
      ? null : Math.abs(cleanSigned(raw.processingSeconds, 86400)),
    // Prioridade 8: tempo total = extraccao local + API (a espera pela
    // confirmacao do utilizador nao e processamento e fica fora).
    extractionSeconds: cleanSigned(raw.extractionSeconds, 86400) === null
      ? null : Math.abs(cleanSigned(raw.extractionSeconds, 86400)),
    apiSeconds: cleanSigned(raw.apiSeconds, 86400) === null
      ? null : Math.abs(cleanSigned(raw.apiSeconds, 86400)),
    totalProcessingSeconds:
      cleanSigned(raw.totalProcessingSeconds, 86400) === null
        ? null : Math.abs(cleanSigned(raw.totalProcessingSeconds, 86400)),
    localProcessingSeconds:
      cleanSigned(raw.localProcessingSeconds, 86400) === null
        ? null : Math.abs(cleanSigned(raw.localProcessingSeconds, 86400)),
    measurement: normalizeAnalysisMeasurement(raw.measurement),
    localMeasurement: normalizeAnalysisMeasurement(raw.localMeasurement),
    evaluations: normalizeAnalysisEvaluations(raw.evaluations),
    comparisonClipIds: [...new Set(
      (Array.isArray(raw.comparisonClipIds) ? raw.comparisonClipIds : [])
        .map(id => cleanText(id, 100)).filter(Boolean))].sort().slice(0, 500),
    comparableConfirmed: cleanSecond(raw.comparableConfirmed) || 0,
    minimumConfirmed: Math.max(1, Math.min(100,
      cleanSecond(raw.minimumConfirmed) || 5)),
    sampleSufficient: raw.sampleSufficient === true,
    verdict: cleanText(raw.verdict, 900),
    warnings: [...new Set((Array.isArray(raw.warnings) ? raw.warnings : [])
      .map(w => cleanText(w, 220)).filter(Boolean))].slice(0, 20),
    error: cleanText(raw.error, 220),
    startedAt: iso(raw.startedAt),
    finishedAt: iso(raw.finishedAt),
    updatedAt: iso(raw.updatedAt) || iso(raw.finishedAt) || iso(raw.startedAt),
    deviceRole: cleanToken(raw.deviceRole) || null
  });
}
export function normalizeNvidiaPocRuns(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : []).forEach(item => {
    const run = normalizeNvidiaPocRun(item);
    if (!run) return;
    const prev = byId[run.id];
    if (!prev || String(run.updatedAt || "") >= String(prev.updatedAt || ""))
      byId[run.id] = run;
  });
  return Object.values(byId)
    .sort((a, b) => String(a.finishedAt || a.startedAt || "")
      .localeCompare(String(b.finishedAt || b.startedAt || "")) || a.id.localeCompare(b.id))
    .slice(-100);
}
export function normalizeNvidiaPoc(raw) {
  const src = isObj(raw) ? raw : {};
  return withUnknown(src, {
    settings: normalizeNvidiaPocSettings(src.settings),
    runs: normalizeNvidiaPocRuns(src.runs),
    suggestions: normalizeLocalAnalysisSuggestions(src.suggestions),
    updatedAt: iso(src.updatedAt)
  });
}
export function mergeNvidiaPoc(local, remote) {
  const a = normalizeNvidiaPoc(local), b = normalizeNvidiaPoc(remote);
  const newerSettings = String(b.settings.updatedAt || "") >
      String(a.settings.updatedAt || "") ||
    (String(b.settings.updatedAt || "") === String(a.settings.updatedAt || "") &&
      JSON.stringify(b.settings).length > JSON.stringify(a.settings).length)
    ? b.settings : a.settings;
  return mergeUnknown(
    String(b.updatedAt || "") > String(a.updatedAt || "") ? a : b,
    String(b.updatedAt || "") > String(a.updatedAt || "") ? b : a, {
    settings: newerSettings,
    runs: normalizeNvidiaPocRuns([...a.runs, ...b.runs]),
    suggestions: normalizeLocalAnalysisSuggestions([
      ...Object.values(a.suggestions), ...Object.values(b.suggestions)]),
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null
  });
}


// Etapa 10: POC tracking anonimo no Mac. Sincronizam-se apenas
// definicoes, execucoes curtas, trilhos anonimos em coordenadas da IMAGEM,
// metricas, zonas nao observadas e identidade atribuida MANUALMENTE depois.
// Frames, MP4, caminho local, blob e coordenadas completas do campo nunca
// entram aqui: a camara segue a bola com pan/zoom e nao ha calibracao que
// permita prometer posicoes completas.
export const TRACKING_COURT_ZONES = Object.freeze([
  { key: "Z1", label: "Z1 ponta esquerda" },
  { key: "Z2", label: "Z2 penetração/6m esquerda" },
  { key: "Z3", label: "Z3 penetração/6m centro" },
  { key: "Z4", label: "Z4 penetração/6m direita" },
  { key: "Z5", label: "Z5 ponta direita" },
  { key: "Z6", label: "Z6 9m esquerda" },
  { key: "Z7", label: "Z7 9m centro" },
  { key: "Z8", label: "Z8 9m direita" }
]);
const TRACKING_ZONE_KEYS = new Set(TRACKING_COURT_ZONES.map(z => z.key));
const cleanTrackingZones = raw => [...new Set((Array.isArray(raw) ? raw : [])
  .map(v => cleanToken(v)).filter(key => /^Z\d{1,2}$/.test(key)))];
const cleanImageSectors = raw => [...new Set((Array.isArray(raw) ? raw : [])
  .map(v => cleanText(v, 8)).filter(v => /^[A-D][1-3]$/.test(v)))].sort();
export function normalizeTrackingPocSettings(raw) {
  const src = isObj(raw) ? raw : {};
  const start = numOrNull(src.startSeconds);
  const duration = numOrNull(src.durationSeconds);
  const interval = numOrNull(src.sampleIntervalSeconds);
  return withUnknown(src, {
    startSeconds: start === null ? 0 : Math.max(0, Math.round(start)),
    // POC curto e explicito: nunca um jogo inteiro disfarcado de teste.
    durationSeconds: duration === null ? 30
      : Math.max(5, Math.min(60, Math.round(duration))),
    sampleIntervalSeconds: interval === null ? 0.5 : Math.max(0.05, Math.min(60, interval)),
    sensitivity: cleanToken(src.sensitivity, "media"),
    visibleCourtZones: cleanTrackingZones(src.visibleCourtZones),
    visibleCourtZonesEnd: cleanTrackingZones(src.visibleCourtZonesEnd),
    updatedAt: iso(src.updatedAt)
  });
}
// Prioridade 9: CIPA nunca entra nos metadados sincronizados do tracking,
// nem como campo conhecido nem escondido em campos desconhecidos/futuros.
function withoutTrackingCipa(value) {
  if (Array.isArray(value)) return value.map(withoutTrackingCipa);
  if (!isObj(value)) return value;
  const out = {};
  Object.entries(value).forEach(([key, item]) => {
    if (/cipa/i.test(key)) return;
    out[key] = withoutTrackingCipa(item);
  });
  return out;
}
function normalizeTrackingIdentity(raw) {
  if (!isObj(raw) || raw.source !== "manual") return null;
  const team = cleanTeam(raw.team);
  const numero = numOrNull(raw.numero);
  const nome = cleanText(raw.nome, 80);
  if (!team && numero === null && !nome) return null;
  return withoutTrackingCipa(withUnknown(raw, {
    team, numero: numero === null ? null : Math.round(numero), nome,
    source: "manual", updatedAt: iso(raw.updatedAt)
  }));
}
export const TRACKING_MANUAL_REVIEW_STATUSES = Object.freeze([
  "por-rever", "correcto", "falso", "fragmentado"]);
function normalizeTrackingManualReview(raw) {
  if (!isObj(raw) || raw.source !== "manual") return null;
  const status = TRACKING_MANUAL_REVIEW_STATUSES.includes(raw.status)
    ? raw.status : "por-rever";
  if (status === "por-rever") return null;
  return withoutTrackingCipa(withUnknown(raw, {
    status, source: "manual", updatedAt: iso(raw.updatedAt)
  }));
}
const cleanTrackingColor = raw => {
  if (!isObj(raw)) return null;
  const parts = [raw.r, raw.g, raw.b].map(v => numOrNull(v));
  if (parts.some(v => v === null)) return null;
  const [r, g, b] = parts.map(v => Math.max(0, Math.min(255, Math.round(v))));
  return { r, g, b };
};
function normalizeTrackingTrack(raw) {
  if (!isObj(raw) || !raw.id) return null;
  const points = (Array.isArray(raw.points) ? raw.points : [])
    .filter(isObj).slice(0, 241).map(point => {
      const t = numOrNull(point.t), x = cleanRatio(point.x), y = cleanRatio(point.y);
      if (t === null || t < 0 || x === null || y === null) return null;
      const height = cleanRatio(point.height);
      return withUnknown(point, {
        t: Math.round(t * 100) / 100, x, y,
        width: cleanRatio(point.width), height,
        footX: cleanRatio(point.footX) ?? x,
        footY: cleanRatio(point.footY) ??
          Math.min(1, y + (height ?? 0.08) / 2),
        footSector: /^[A-D][1-3]$/.test(String(point.footSector || ""))
          ? String(point.footSector) : "",
        sector: /^[A-Z][1-9]$/.test(String(point.sector || ""))
          ? String(point.sector) : "",
        strength: cleanRatio(point.strength),
        color: cleanTrackingColor(point.color),
        observed: point.estimated !== true,
        estimated: point.estimated === true
      });
    }).filter(Boolean);
  const start = cleanSigned(raw.startSecond, 86400);
  const end = cleanSigned(raw.endSecond, 86400);
  return withoutTrackingCipa(withUnknown(raw, {
    id: cleanText(raw.id, 80),
    label: cleanText(raw.label, 40),
    startSecond: start === null ? (points[0] ? points[0].t : null) : Math.abs(start),
    endSecond: end === null ? (points.length ? points[points.length - 1].t : null) : Math.abs(end),
    points,
    pointCount: cleanSecond(raw.pointCount) ||
      points.filter(point => !point.estimated).length,
    observedPointCount: cleanSecond(raw.observedPointCount) ||
      points.filter(point => !point.estimated).length,
    estimatedPointCount: cleanSecond(raw.estimatedPointCount) ||
      points.filter(point => point.estimated).length,
    color: cleanTrackingColor(raw.color),
    colorSuggestion: isObj(raw.colorSuggestion) &&
      raw.colorSuggestion.source === "cor-camisola-sugestao" &&
      [1, 2].includes(raw.colorSuggestion.group)
      ? { group: raw.colorSuggestion.group,
          confidence: cleanRatio(raw.colorSuggestion.confidence),
          source: "cor-camisola-sugestao" } : null,
    expectedPoints: cleanSecond(raw.expectedPoints) || points.length,
    continuity: cleanRatio(raw.continuity),
    gaps: cleanSecond(raw.gaps) || 0,
    suspectedSwaps: cleanSecond(raw.suspectedSwaps) || 0,
    meanStrength: cleanRatio(raw.meanStrength),
    sectors: cleanImageSectors(raw.sectors),
    manualIdentity: normalizeTrackingIdentity(raw.manualIdentity),
    manualReview: normalizeTrackingManualReview(raw.manualReview),
    updatedAt: iso(raw.updatedAt)
  }));
}
function normalizeTrackingMetrics(raw) {
  if (!isObj(raw)) return null;
  const count = field => cleanSecond(raw[field]) || 0;
  const decimal = field => {
    const value = cleanSigned(raw[field], 100000);
    return value === null ? null : Math.abs(value);
  };
  return withoutTrackingCipa(withUnknown(raw, {
    frames: count("frames"), framesWithDetections: count("framesWithDetections"),
    detections: count("detections"), tracks: count("tracks"),
    detectionCoverage: cleanRatio(raw.detectionCoverage),
    meanDetectionsPerFrame: decimal("meanDetectionsPerFrame"),
    meanTrackSeconds: decimal("meanTrackSeconds"),
    meanContinuity: cleanRatio(raw.meanContinuity),
    fragmentedTracks: count("fragmentedTracks"),
    fragmentationPerMinute: decimal("fragmentationPerMinute"),
    suspectedIdentitySwaps: count("suspectedIdentitySwaps"),
    // Sem extrapolacao de segundos para 10 minutos (prioridade 9).
    suspectedSwapsPer10Minutes: null,
    usableTracks: count("usableTracks"),
    shortTracks: count("shortTracks"),
    onePointTracks: count("onePointTracks"),
    meanContinuityUsable: cleanRatio(raw.meanContinuityUsable),
    manuallyReviewedTracks: count("manuallyReviewedTracks"),
    manualCorrectTracks: count("manualCorrectTracks"),
    manualFalseTracks: count("manualFalseTracks"),
    manualFragmentedTracks: count("manualFragmentedTracks"),
    manualExpectedTracks: count("manualExpectedTracks"),
    manualTruePositives: count("manualTruePositives"),
    manualPrecision: cleanRatio(raw.manualPrecision),
    manualRecall: cleanRatio(raw.manualRecall),
    manualF1: cleanRatio(raw.manualF1),
    duplicateManualIdentities: count("duplicateManualIdentities"),
    cameraMotionMean: cleanRatio(raw.cameraMotionMean),
    observedCourtZoneCoverage: cleanRatio(raw.observedCourtZoneCoverage),
    imageSectorMotionCoverage: cleanRatio(raw.imageSectorMotionCoverage),
    manuallyIdentifiedTracks: count("manuallyIdentifiedTracks"),
    observedPoints: count("observedPoints"),
    estimatedPoints: count("estimatedPoints"),
    colorSuggestedTracks: count("colorSuggestedTracks"),
    colorGroupSeparation: decimal("colorGroupSeparation"),
    colorGroupConfidence: cleanRatio(raw.colorGroupConfidence)
  }));
}
// Verdade manual do tracking: precisao/recall so existem com revisao do
// Andre e contagem esperada de trilhos reais. Duplicar a mesma atleta em
// varios trilhos nao inflaciona verdadeiros positivos.
export function trackingManualTruth(tracks, groundTruth) {
  const list = Array.isArray(tracks) ? tracks : [];
  const expected = isObj(groundTruth)
    ? Math.max(0, Math.round(numOrNull(groundTruth.expectedTracks) || 0)) : 0;
  const reviewed = list.filter(t => t.manualReview &&
    t.manualReview.status !== "por-rever");
  const correct = reviewed.filter(t => t.manualReview.status === "correcto");
  const identityKey = identity => identity && identity.nome
    ? [identity.team || "", identity.numero ?? "",
       String(identity.nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
         .toLowerCase().trim()].join("|") : "";
  const seenCorrect = new Set();
  let uniqueCorrect = 0;
  correct.forEach(track => {
    const key = identityKey(track.manualIdentity);
    if (key && seenCorrect.has(key)) return;
    if (key) seenCorrect.add(key);
    uniqueCorrect++;
  });
  const truePositives = expected ? Math.min(uniqueCorrect, expected) : uniqueCorrect;
  const precision = reviewed.length ? truePositives / reviewed.length : null;
  const recall = expected ? truePositives / expected : null;
  const byIdentity = {};
  list.forEach(track => {
    const key = identityKey(track.manualIdentity);
    if (key) byIdentity[key] = (byIdentity[key] || 0) + 1;
  });
  const duplicateIdentities = Object.values(byIdentity).filter(n => n > 1).length;
  const duplicateTracks = Object.values(byIdentity)
    .reduce((n, count) => n + Math.max(0, count - 1), 0);
  const usable = list.filter(t => (t.pointCount || 0) >= 5 &&
    ((t.endSecond ?? 0) - (t.startSecond ?? 0)) >= 2 &&
    (t.continuity ?? 0) >= 0.6);
  return {
    expectedTracks: expected,
    reviewedTracks: reviewed.length,
    correctTracks: correct.length,
    falseTracks: reviewed.filter(t => t.manualReview.status === "falso").length,
    fragmentedTracks: reviewed.filter(t =>
      t.manualReview.status === "fragmentado").length,
    truePositives,
    precision: precision === null ? null : Math.round(precision * 1000) / 1000,
    recall: recall === null ? null : Math.round(recall * 1000) / 1000,
    f1: precision && recall
      ? Math.round(2 * precision * recall / (precision + recall) * 1000) / 1000
      : (precision === 0 || recall === 0 ? 0 : null),
    reviewCoverage: usable.length
      ? Math.round(reviewed.filter(t => usable.includes(t)).length /
          usable.length * 1000) / 1000 : null,
    usableTracks: usable.length,
    duplicateIdentities, duplicateTracks
  };
}
function normalizeTrackingGroundTruth(raw) {
  if (!isObj(raw) || raw.source !== "manual") return null;
  const expected = numOrNull(raw.expectedTracks);
  if (expected === null || expected <= 0) return null;
  return withoutTrackingCipa(withUnknown(raw, {
    expectedTracks: Math.max(1, Math.min(40, Math.round(expected))),
    source: "manual", updatedAt: iso(raw.updatedAt)
  }));
}
export function normalizeTrackingPocRun(raw) {
  if (!isObj(raw) || !raw.id) return null;
  const settings = normalizeTrackingPocSettings(raw);
  const visibleCourtZones = cleanTrackingZones(raw.visibleCourtZones)
    .filter(key => TRACKING_ZONE_KEYS.has(key));
  const visibleCourtZonesEnd = cleanTrackingZones(raw.visibleCourtZonesEnd)
    .filter(key => TRACKING_ZONE_KEYS.has(key));
  const observedCourtZones = [...new Set([
    ...visibleCourtZones, ...visibleCourtZonesEnd])].sort();
  const alwaysObservedCourtZones = visibleCourtZonesEnd.length
    ? visibleCourtZones.filter(key => visibleCourtZonesEnd.includes(key))
    : [];
  const tracks = (Array.isArray(raw.tracks) ? raw.tracks : [])
    .map(normalizeTrackingTrack).filter(Boolean).slice(0, 40);
  const groundTruth = normalizeTrackingGroundTruth(raw.groundTruth);
  const truth = trackingManualTruth(tracks, groundTruth);
  const baseMetrics = normalizeTrackingMetrics(raw.metrics);
  const usable = tracks.filter(t => (t.pointCount || 0) >= 5 &&
    ((t.endSecond ?? 0) - (t.startSecond ?? 0)) >= 2 &&
    (t.continuity ?? 0) >= 0.6);
  const metrics = baseMetrics ? {
    ...baseMetrics,
    tracks: tracks.length,
    usableTracks: usable.length,
    shortTracks: tracks.length - usable.length,
    onePointTracks: tracks.filter(t => (t.pointCount || 0) <= 1).length,
    meanContinuityUsable: usable.length
      ? Math.round(usable.reduce((n, t) => n + (t.continuity || 0), 0) /
          usable.length * 1000) / 1000 : null,
    manuallyReviewedTracks: truth.reviewedTracks,
    manualCorrectTracks: truth.correctTracks,
    manualFalseTracks: truth.falseTracks,
    manualFragmentedTracks: truth.fragmentedTracks,
    manualExpectedTracks: truth.expectedTracks,
    manualTruePositives: truth.truePositives,
    manualPrecision: truth.precision,
    manualRecall: truth.recall,
    manualF1: truth.f1,
    duplicateManualIdentities: truth.duplicateIdentities,
    manuallyIdentifiedTracks: tracks.filter(t => t.manualIdentity).length,
    observedCourtZoneCoverage: Math.round(
      observedCourtZones.length / TRACKING_COURT_ZONES.length * 1000) / 1000
  } : null;
  const zoneDeclarationUncertain = !!metrics &&
    (metrics.cameraMotionMean ?? 0) >= 0.20 &&
    (!visibleCourtZonesEnd.length ||
      visibleCourtZones.join(",") !== visibleCourtZonesEnd.join(","));
  return withoutTrackingCipa(withUnknown(raw, {
    id: cleanText(raw.id, 80),
    status: cleanToken(raw.status, "concluido"),
    startSeconds: settings.startSeconds,
    durationSeconds: settings.durationSeconds,
    sampleIntervalSeconds: settings.sampleIntervalSeconds,
    sensitivity: settings.sensitivity,
    frames: cleanSecond(raw.frames) || 0,
    failedFrames: cleanSecond(raw.failedFrames) || 0,
    detections: cleanSecond(raw.detections) || 0,
    tracks, metrics, groundTruth,
    visibleCourtZones, visibleCourtZonesEnd,
    observedCourtZones, alwaysObservedCourtZones,
    zoneDeclarationUncertain,
    unobservedCourtZones: TRACKING_COURT_ZONES.map(z => z.key)
      .filter(key => !observedCourtZones.includes(key)),
    imageSectorsWithMotion: cleanImageSectors(raw.imageSectorsWithMotion),
    imageSectorsWithoutMotion: cleanImageSectors(raw.imageSectorsWithoutMotion),
    algorithmVersion: cleanToken(raw.algorithmVersion) || null,
    cacheKey: /^trk-[0-9a-f]{16}$/.test(String(raw.cacheKey || ""))
      ? String(raw.cacheKey) : null,
    sourceFingerprint: isObj(raw.sourceFingerprint) &&
      raw.sourceFingerprint.name ? {
        name: String(raw.sourceFingerprint.name).split(/[\\/]/).pop().slice(0, 180),
        size: cleanSecond(raw.sourceFingerprint.size),
        lastModified: numOrNull(raw.sourceFingerprint.lastModified),
        durationSeconds: cleanSecond(raw.sourceFingerprint.durationSeconds)
      } : null,
    verdict: cleanText(raw.verdict, 360),
    warnings: [...new Set((Array.isArray(raw.warnings) ? raw.warnings : [])
      .map(w => cleanText(w, 240)).filter(Boolean))].slice(0, 20),
    error: cleanText(raw.error, 240),
    startedAt: iso(raw.startedAt), finishedAt: iso(raw.finishedAt),
    updatedAt: iso(raw.updatedAt) || iso(raw.finishedAt) || iso(raw.startedAt),
    deviceRole: cleanToken(raw.deviceRole) || null
  }));
}
export function normalizeTrackingPocRuns(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : []).forEach(item => {
    const run = normalizeTrackingPocRun(item);
    if (!run) return;
    const prev = byId[run.id];
    if (!prev || String(run.updatedAt || "") >= String(prev.updatedAt || ""))
      byId[run.id] = run;
  });
  return Object.values(byId)
    .sort((a, b) => String(a.finishedAt || a.startedAt || "")
      .localeCompare(String(b.finishedAt || b.startedAt || "")) || a.id.localeCompare(b.id))
    .slice(-100);
}
export function normalizeTrackingPoc(raw) {
  const src = isObj(raw) ? raw : {};
  return withoutTrackingCipa(withUnknown(src, {
    settings: normalizeTrackingPocSettings(src.settings),
    runs: normalizeTrackingPocRuns(src.runs),
    updatedAt: iso(src.updatedAt)
  }));
}
export function mergeTrackingPoc(local, remote) {
  const a = normalizeTrackingPoc(local), b = normalizeTrackingPoc(remote);
  const newerSettings = String(b.settings.updatedAt || "") >
      String(a.settings.updatedAt || "") ||
    (String(b.settings.updatedAt || "") === String(a.settings.updatedAt || "") &&
      JSON.stringify(b.settings).length > JSON.stringify(a.settings).length)
    ? b.settings : a.settings;
  return withoutTrackingCipa(mergeUnknown(
    String(b.updatedAt || "") > String(a.updatedAt || "") ? a : b,
    String(b.updatedAt || "") > String(a.updatedAt || "") ? b : a, {
    settings: newerSettings,
    runs: normalizeTrackingPocRuns([...a.runs, ...b.runs]),
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null
  }));
}
