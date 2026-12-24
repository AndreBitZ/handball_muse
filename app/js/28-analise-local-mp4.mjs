// handball_muse modulo 28-analise-local-mp4.mjs - etapa 8 pos-jogo.
// Nucleo PURO da analise local do MP4 no Mac M3 Pro: recebe amostras de
// sinal extraidas no aparelho (movimento por zonas, audio, alteracao na
// zona do marcador) e devolve paragens, fronteiras de movimento, buzinas
// candidatas e SUGESTOES de inicio/fim dos cortes. Nada aqui aplica
// sugestoes sozinho: aplicar e explicito (applyLocalAnalysisSuggestions,
// chamado por botao no Mac) e cortes confirmados servem so para medir
// erro/correcções evitadas. Sem DOM, sem rede, sem upload, sem API: o
// video, os frames e o audio nunca saem do Mac.
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.108.0";
import { HandballClipReview } from "./25-revisao-cortes.mjs?v=v8.108.0";

export const LOCAL_ANALYSIS_SCOPES = Object.freeze([
  { key: "ativos", label: "Activos (por rever + confirmados p/ medir)" },
  { key: "propostos", label: "Só por rever (sugestões aplicáveis)" },
  { key: "confirmados", label: "Só confirmados (medição)" },
  { key: "todos", label: "Todos excepto rejeitados" }
]);
export const LOCAL_ANALYSIS_LIMITS = Object.freeze({
  maxSamples: 20000,          // amostras de frame por execucao
  minConfidenceScore: 0.42
});

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const num = v => (v === null || v === undefined || v === "" ||
  !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = v => Math.max(0, Math.min(1, Number(v) || 0));
const round1 = v => Math.round(v * 10) / 10;
const round3 = v => Math.round(v * 1000) / 1000;
const clone = v => JSON.parse(JSON.stringify(v));

function percentile(values, q) {
  const sorted = values.filter(v => v !== null && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (!sorted.length) return null;
  const at = Math.min(sorted.length - 1,
    Math.max(0, Math.floor(q * sorted.length)));
  return sorted[at];
}
function median(values) { return percentile(values, 0.5); }
function mean(values) {
  const list = values.filter(v => v !== null && Number.isFinite(v));
  return list.length ? list.reduce((n, v) => n + v, 0) / list.length : null;
}

// Amostra de sinal: {t, motion, cameraMotion, brightness, scoreboard,
// audioRms, audioPeak, tonalRatio, dominantFrequency}. Campos em falta
// ficam null: sinal nao medido nao vira zero nem fronteira inventada.
export function normalizeSignalSamples(raw) {
  const byTime = new Map();
  (Array.isArray(raw) ? raw : []).forEach(item => {
    if (!isObj(item)) return;
    const t = num(item.t ?? item.second ?? item.time);
    if (t === null || t < 0) return;
    const key = Math.round(t * 4) / 4;
    const prev = byTime.get(key) || { t: key };
    ["motion", "cameraMotion", "brightness", "scoreboard", "audioRms",
      "audioPeak", "tonalRatio", "dominantFrequency"].forEach(field => {
        const value = num(item[field]);
        if (value !== null) prev[field] = Math.max(0, value);
      });
    byTime.set(key, prev);
  });
  return [...byTime.values()].sort((a, b) => a.t - b.t).map(sample => ({
    t: sample.t,
    motion: sample.motion ?? null,
    cameraMotion: sample.cameraMotion ?? null,
    brightness: sample.brightness ?? null,
    scoreboard: sample.scoreboard ?? null,
    audioRms: sample.audioRms ?? null,
    audioPeak: sample.audioPeak ?? null,
    tonalRatio: sample.tonalRatio ?? null,
    dominantFrequency: sample.dominantFrequency ?? null
  }));
}

function inferInterval(samples, field) {
  const times = samples.filter(s => s[field] !== null).map(s => s.t);
  const gaps = [];
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    if (gap > 0 && gap <= 10) gaps.push(gap);
  }
  return median(gaps) || 1;
}
function smoothField(samples, field) {
  const points = samples.filter(s => s[field] !== null);
  return points.map((point, i) => {
    const window = [points[i - 1], point, points[i + 1]]
      .filter(p => p && Math.abs(p.t - point.t) <= 2.01)
      .map(p => p[field]);
    return { ...point, raw: point[field], value: median(window) };
  });
}

// Detecta paragens/fronteiras de movimento, buzinas candidatas e
// alteracoes na zona do marcador. Limiares adaptativos por percentis do
// proprio video: a filmagem segue a bola (pan/zoom), por isso movimento
// global uniforme (camera) reduz a forca da fronteira em vez de a criar.
export function detectSignalEvents(rawSamples, options = {}) {
  const samples = normalizeSignalSamples(rawSamples);
  const warnings = [];
  const motionPoints = smoothField(samples, "motion");
  const audioPoints = smoothField(samples, "audioRms");
  // Marcador: sem suavizacao por mediana, que apagaria o pico curto da
  // mudanca de digitos; usa-se a amostra crua e exige-se vizinho estavel.
  const scoreboardPoints = samples.filter(s => s.scoreboard !== null)
    .map(s => ({ ...s, raw: s.scoreboard, value: s.scoreboard }));
  const motionInterval = inferInterval(samples, "motion");
  const audioInterval = inferInterval(samples, "audioRms");

  const motionValues = motionPoints.map(p => p.value);
  const motionP90 = percentile(motionValues, 0.9);
  const motionMedian = median(motionValues);
  const motionContrast = motionP90 && motionMedian !== null
    ? motionP90 / Math.max(motionMedian, 1e-6) : 0;
  const stoppages = [], motionStarts = [], motionEnds = [];
  if (options.useMotion !== false && motionPoints.length >= 5 && motionP90 > 0) {
    if (motionContrast < 1.8)
      warnings.push("Movimento com pouco contraste no MP4: paragens/fronteiras fracas, sugestões com confiança baixa.");
    const lowAt = Math.max(0.12, 0.28);
    const highAt = 0.55;
    const norm = p => clamp01(p.value / motionP90);
    const cameraAt = p => p.cameraMotion === null ? 0 : clamp01(p.cameraMotion);
    let lowRun = null;
    const closeLowRun = nextPoint => {
      if (!lowRun) return;
      const duration = lowRun.last.t - lowRun.first.t + motionInterval;
      if (duration >= 3) {
        const strength = clamp01(0.45 + Math.min(0.4, duration / 30) +
          (lowRun.meanNorm <= 0.12 ? 0.15 : 0));
        stoppages.push({
          kind: "paragem", startSecond: Math.round(lowRun.first.t),
          endSecond: Math.round(lowRun.last.t + motionInterval),
          durationSeconds: round1(duration), strength: round3(strength)
        });
        if (nextPoint && norm(nextPoint) >= highAt) {
          motionStarts.push({
            kind: "movimento", side: "inicio",
            second: Math.round(nextPoint.t),
            strength: round3(clamp01(strength * (1 - 0.55 * cameraAt(nextPoint)))),
            cameraMotion: round3(cameraAt(nextPoint)),
            label: "Movimento retoma após paragem"
          });
        }
      }
      lowRun = null;
    };
    let wasHigh = false;
    motionPoints.forEach((point, i) => {
      const value = norm(point);
      const prev = motionPoints[i - 1];
      const gap = prev ? point.t - prev.t : 0;
      if (gap > Math.max(3, motionInterval * 3)) {
        closeLowRun(null);
        wasHigh = false;
      }
      if (value <= lowAt) {
        if (!lowRun)
          lowRun = { first: point, last: point, values: [value], meanNorm: value };
        else {
          lowRun.last = point;
          lowRun.values.push(value);
          lowRun.meanNorm = mean(lowRun.values);
        }
        if (wasHigh && prev) {
          motionEnds.push({
            kind: "movimento", side: "fim",
            second: Math.round(point.t),
            strength: round3(clamp01((0.55 + 0.35 * norm(prev)) *
              (1 - 0.55 * cameraAt(point)))),
            cameraMotion: round3(cameraAt(point)),
            label: "Movimento pára (paragem provável)"
          });
        }
        wasHigh = false;
      } else {
        closeLowRun(point);
        wasHigh = value >= highAt;
      }
    });
    closeLowRun(null);
  } else if (options.useMotion !== false) {
    warnings.push("Sem amostras de movimento suficientes: sem paragens/fronteiras de movimento.");
  }

  const buzzerCandidates = [];
  if (options.useAudio !== false && audioPoints.length >= 4) {
    const rmsValues = audioPoints.map(p => p.value);
    const rmsMedian = median(rmsValues) || 0;
    const rmsP95 = percentile(rmsValues, 0.95) || 0;
    const loudAt = Math.max(0.06, rmsMedian * 2.4, rmsP95 * 0.55);
    let run = null;
    const closeRun = () => {
      if (!run) return;
      const duration = run.last.t - run.first.t + audioInterval;
      if (duration >= 0.6) {
        const tonal = mean(run.points.map(p => p.tonalRatio));
        const freq = median(run.points.map(p => p.dominantFrequency)
          .filter(v => v !== null && v > 0));
        const strength = clamp01(0.4 +
          Math.min(0.3, (run.peakRms / Math.max(loudAt, 1e-6) - 1) * 0.2) +
          (tonal === null ? 0 : Math.min(0.3, tonal * 0.45)) +
          Math.min(0.15, duration / 12));
        buzzerCandidates.push({
          kind: "buzina",
          startSecond: Math.round(run.first.t),
          endSecond: Math.round(run.last.t + audioInterval),
          durationSeconds: round1(duration),
          strength: round3(strength),
          tonalRatio: tonal === null ? null : round3(tonal),
          dominantFrequency: freq === null ? null : Math.round(freq),
          label: "Buzina candidata (som forte" +
            (tonal !== null && tonal >= 0.3 ? " e tonal" : "") +
            "; apito/gritos podem imitar)"
        });
      }
      run = null;
    };
    audioPoints.forEach(point => {
      const tonalOk = point.tonalRatio === null || point.tonalRatio >= 0.22;
      const loud = point.value >= loudAt && tonalOk;
      if (loud) {
        if (run && point.t - run.last.t > Math.max(1.25, audioInterval * 3))
          closeRun();
        if (!run) run = { first: point, last: point, points: [point], peakRms: point.value };
        else {
          run.last = point;
          run.points.push(point);
          run.peakRms = Math.max(run.peakRms, point.value);
        }
      } else if (run && point.t - run.last.t > Math.max(1.25, audioInterval * 3)) {
        closeRun();
      }
    });
    closeRun();
  } else if (options.useAudio !== false) {
    warnings.push("Sem amostras de áudio: buzina não avaliada neste MP4.");
  }

  const scoreboardChanges = [];
  if (options.useScoreboard && scoreboardPoints.length >= 5) {
    const values = scoreboardPoints.map(p => p.value);
    const p95 = percentile(values, 0.95) || 0;
    const med = median(values) || 0;
    const changeAt = Math.max(0.015, med * 3, p95 * 0.5);
    scoreboardPoints.forEach((point, i) => {
      const next = scoreboardPoints[i + 1];
      const prev = scoreboardPoints[i - 1];
      if (point.value < changeAt) return;
      if (prev && prev.value >= changeAt) return; // so o inicio da mudanca
      if (next && next.value >= changeAt * 1.6) return; // tremida continua
      scoreboardChanges.push({
        kind: "marcador", second: Math.round(point.t),
        strength: round3(clamp01(0.45 + Math.min(0.4,
          (point.value / Math.max(changeAt, 1e-6) - 1) * 0.2))),
        label: "Zona do marcador alterou (sem leitura de dígitos)"
      });
    });
  } else if (options.useScoreboard) {
    warnings.push("Marcador opcional sem amostras: define a zona do marcador e analisa outra vez.");
  }

  return {
    samples: samples.length,
    motionSamples: motionPoints.length,
    audioSamples: audioPoints.length,
    scoreboardSamples: scoreboardPoints.length,
    motionIntervalSeconds: motionInterval,
    audioIntervalSeconds: audioInterval,
    stoppages, motionStarts, motionEnds, buzzerCandidates, scoreboardChanges,
    warnings
  };
}

function scopeAllows(scope, clip) {
  if (scope === "propostos") return clip.status === "proposto";
  if (scope === "confirmados") return clip.status === "confirmado";
  return clip.status !== "rejeitado";
}
export function analysisClips(clips, scope = "ativos") {
  const seen = new Set();
  return Object.values(clips || {})
    .filter(clip => clip && clip.id && !seen.has(clip.id) && seen.add(clip.id))
    .filter(clip => scopeAllows(scope, clip))
    .filter(clip => Number.isFinite(Number(clip.startSeconds)) &&
      Number.isFinite(Number(clip.endSeconds)) &&
      Number(clip.endSeconds) > Number(clip.startSeconds))
    .sort((a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id));
}

// Plano de amostragem: so janelas dos cortes (+ raio de procura), tempos
// unicos ordenados para o Mac fazer seeks sequenciais no MP4 local.
export function audioWindowsForClips(clips, options = {}) {
  const settings = HandballPostgameSync.normalizeLocalAnalysisSettings(options);
  const radius = settings.searchRadiusSeconds;
  const duration = num(options.durationSeconds);
  const windows = analysisClips(clips, settings.scope).map(clip => ({
    startSecond: Math.max(0, Math.floor(clip.startSeconds - radius - 2)),
    endSecond: Math.ceil(duration === null ? clip.endSeconds + radius + 2
      : Math.min(duration, clip.endSeconds + radius + 2))
  })).filter(w => w.endSecond > w.startSecond)
    .sort((a, b) => a.startSecond - b.startSecond);
  const merged = [];
  windows.forEach(window => {
    const last = merged[merged.length - 1];
    if (last && window.startSecond <= last.endSecond)
      last.endSecond = Math.max(last.endSecond, window.endSecond);
    else merged.push({ ...window });
  });
  return merged;
}

export function buildAnalysisPlan(clips, options = {}) {
  const settings = HandballPostgameSync.normalizeLocalAnalysisSettings(options);
  const selected = analysisClips(clips, settings.scope);
  const radius = settings.searchRadiusSeconds;
  const duration = num(options.durationSeconds);
  const warnings = [];
  const timesFor = interval => {
    const times = new Set();
    selected.forEach(clip => {
      const from = Math.max(0, Math.floor((clip.startSeconds - radius - 2) / interval) * interval);
      const to = clip.endSeconds + radius + 2;
      for (let t = from; t <= to; t += interval) {
        const second = Math.round(t * 2) / 2;
        if (duration === null || second <= duration) times.add(second);
      }
    });
    return [...times].sort((a, b) => a - b);
  };
  // Prioridade 7: truncar a lista de tempos deixava os cortes tardios sem
  // amostras mas contados como analisados. Em vez disso a amostragem fica
  // mais grossa ate caber, para TODOS os cortes terem cobertura; o
  // intervalo efectivo vai no aviso e na execucao.
  let interval = settings.sampleIntervalSeconds;
  let sampleTimes = timesFor(interval);
  while (sampleTimes.length > LOCAL_ANALYSIS_LIMITS.maxSamples && interval < 64) {
    interval *= 2;
    sampleTimes = timesFor(interval);
  }
  let analyzedClips = selected, skippedClips = [];
  if (sampleTimes.length > LOCAL_ANALYSIS_LIMITS.maxSamples) {
    // Ultimo recurso (ambito enorme): analisar um prefixo de cortes com
    // cobertura completa e declarar os restantes por analisar, nunca
    // contar cortes sem amostras como analisados.
    analyzedClips = [];
    const kept = new Set();
    for (const clip of selected) {
      const from = Math.max(0, Math.floor((clip.startSeconds - radius - 2) / interval) * interval);
      const own = [];
      for (let t = from; t <= clip.endSeconds + radius + 2; t += interval) {
        const second = Math.round(t * 2) / 2;
        if (duration === null || second <= duration) own.push(second);
      }
      const fresh = own.filter(t => !kept.has(t));
      if (kept.size + fresh.length > LOCAL_ANALYSIS_LIMITS.maxSamples) {
        skippedClips.push(clip);
        continue;
      }
      fresh.forEach(t => kept.add(t));
      analyzedClips.push(clip);
    }
    sampleTimes = [...kept].sort((a, b) => a - b);
    warnings.push(skippedClips.length + " corte(s) ficaram por analisar nesta " +
      "execução (limite de amostras): reduz o âmbito ou analisa outra vez. " +
      "Não contam como analisados nem entram na medição.");
  } else if (interval !== settings.sampleIntervalSeconds) {
    warnings.push("Amostragem ajustada para " + String(interval).replace(".", ",") +
      "s para todos os " + selected.length + " corte(s) terem cobertura " +
      "dentro do limite de amostras (em vez de truncar os cortes tardios).");
  }
  if (!selected.length)
    warnings.push("Sem cortes neste âmbito. Gera cortes primeiro (etapa 4) e confirma alguns para medir (etapa 5).");
  const audioWindows = audioWindowsForClips(
    Object.fromEntries(analyzedClips.map(c => [c.id, c])),
    { ...settings, durationSeconds: duration });
  return {
    settings, clips: analyzedClips, skippedClips,
    analyzedClipIds: analyzedClips.map(c => c.id),
    skippedClipIds: skippedClips.map(c => c.id),
    sampleTimes, effectiveSampleIntervalSeconds: interval,
    audioWindows,
    audioWindowSeconds: audioWindows.reduce(
      (n, w) => n + (w.endSecond - w.startSecond), 0),
    estimatedSamples: sampleTimes.length, warnings
  };
}

// Cobertura real depois da amostragem: corte so conta como analisado se
// tiver amostras de sinal suficientes na sua janela (+ raio). Frames que
// falharam nao viram analise inventada.
export function analysisCoverage(plan, rawSamples, options = {}) {
  const settings = HandballPostgameSync.normalizeLocalAnalysisSettings(
    options.settings || (plan && plan.settings) || options);
  const radius = settings.searchRadiusSeconds;
  const samples = normalizeSignalSamples(rawSamples);
  const minSamples = Math.max(2, Math.round(num(options.minSamples) ?? 3));
  const analyzedClipIds = [], skippedClipIds = [...((plan && plan.skippedClipIds) || [])];
  ((plan && plan.clips) || []).forEach(clip => {
    const count = samples.filter(sample =>
      (sample.motion !== null || sample.audioRms !== null ||
        sample.scoreboard !== null) &&
      sample.t >= clip.startSeconds - radius - 2 &&
      sample.t <= clip.endSeconds + radius + 2).length;
    if (count >= minSamples) analyzedClipIds.push(clip.id);
    else skippedClipIds.push(clip.id);
  });
  return { analyzedClipIds, skippedClipIds };
}

function candidateScore(candidate, currentSecond, radius) {
  const distance = Math.abs((candidate.suggested ?? candidate.second) - currentSecond);
  const proximity = 1 - Math.min(1, distance / Math.max(1, radius + 4));
  return clamp01((candidate.strength || 0.5) * 0.72 + proximity * 0.28);
}
function pickCandidate(candidates, currentSecond, radius) {
  let best = null;
  candidates.forEach(candidate => {
    const score = candidateScore(candidate, currentSecond, radius);
    if (!best || score > best.score) best = { ...candidate, score };
  });
  return best;
}

// Sugere janela por corte. Confirmados recebem avaliacao de medicao
// (status "medicao", nunca aplicavel); rejeitados ficam fora.
export function suggestClipWindows(clips, signalEvents, options = {}) {
  const settings = HandballPostgameSync.normalizeLocalAnalysisSettings(options);
  const radius = settings.searchRadiusSeconds;
  const events = signalEvents || {};
  const now = options.now || new Date().toISOString();
  const runId = options.runId || "";
  const analyzedIds = Array.isArray(options.analyzedClipIds)
    ? new Set(options.analyzedClipIds.map(String)) : null;
  const selected = analysisClips(clips, settings.scope)
    .filter(clip => !analyzedIds || analyzedIds.has(clip.id));
  const suggestions = {};
  const evaluations = [];
  selected.forEach(clip => {
    const start = Math.round(clip.startSeconds);
    const end = Math.round(clip.endSeconds);
    const eventSecond = num(clip.videoEventSecond) ??
      Math.round((start + end) / 2);
    const evidence = [];
    let suggestedStart = start, suggestedEnd = end;
    let startScore = 0, endScore = 0;

    const startCandidates = [
      ...(events.motionStarts || []).map(c => ({
        kind: "movimento", side: "inicio", second: c.second,
        strength: c.strength, label: c.label,
        suggested: Math.max(0, c.second - 2)
      })),
      ...(events.stoppages || []).map(c => ({
        kind: "paragem", side: "inicio", second: c.endSecond,
        strength: c.strength, label: "Paragem termina; jogo retoma",
        suggested: Math.max(0, c.endSecond - 2)
      }))
    ].filter(c => c.suggested >= start - radius &&
      c.suggested <= Math.min(eventSecond - 1, start + radius));
    const bestStart = pickCandidate(startCandidates, start, radius);
    if (bestStart && Math.abs(bestStart.suggested - start) >= 1 &&
        bestStart.score >= LOCAL_ANALYSIS_LIMITS.minConfidenceScore) {
      suggestedStart = bestStart.suggested;
      startScore = bestStart.score;
      evidence.push({ kind: bestStart.kind, side: "inicio",
        second: bestStart.second, strength: bestStart.strength,
        label: bestStart.label });
    }

    const endCandidates = [
      ...(events.motionEnds || []).map(c => ({
        kind: "movimento", side: "fim", second: c.second,
        strength: c.strength, label: c.label, suggested: c.second + 2
      })),
      ...(events.stoppages || []).map(c => ({
        kind: "paragem", side: "fim", second: c.startSecond,
        strength: c.strength, label: "Paragem começa", suggested: c.startSecond + 2
      })),
      ...(events.buzzerCandidates || []).map(c => ({
        kind: "buzina", side: "fim", second: c.startSecond,
        strength: c.strength, label: c.label, suggested: c.endSecond + 1
      })),
      ...(events.scoreboardChanges || []).map(c => ({
        kind: "marcador", side: "fim", second: c.second,
        strength: c.strength, label: c.label, suggested: c.second + 2
      }))
    ].filter(c => c.suggested >= Math.max(eventSecond + 1, end - radius) &&
      c.suggested <= end + radius);
    const bestEnd = pickCandidate(endCandidates, end, radius);
    if (bestEnd && Math.abs(bestEnd.suggested - end) >= 1 &&
        bestEnd.score >= LOCAL_ANALYSIS_LIMITS.minConfidenceScore) {
      suggestedEnd = bestEnd.suggested;
      endScore = bestEnd.score;
      evidence.push({ kind: bestEnd.kind, side: "fim",
        second: bestEnd.second, strength: bestEnd.strength,
        label: bestEnd.label });
    }
    if (suggestedEnd <= suggestedStart) {
      suggestedStart = start;
      suggestedEnd = end;
      evidence.length = 0;
      startScore = 0;
      endScore = 0;
    }
    const changed = suggestedStart !== start || suggestedEnd !== end;
    const score = changed
      ? clamp01(Math.max(startScore, endScore) * 0.75 +
          Math.min(startScore || endScore, endScore || startScore) * 0.25)
      : 0;
    const evaluation = {
      clipId: clip.id, status: clip.status,
      currentStartSeconds: start, currentEndSeconds: end,
      suggestedStartSeconds: suggestedStart, suggestedEndSeconds: suggestedEnd,
      changed, score: round3(score), evidence
    };
    evaluations.push(evaluation);
    if (!changed) return;
    const confidence = score >= 0.72 ? "alta" : score >= 0.55 ? "media" : "baixa";
    const parts = [];
    if (suggestedStart !== start)
      parts.push("início " + (suggestedStart < start ? "recua " : "avança ") +
        Math.abs(suggestedStart - start) + "s");
    if (suggestedEnd !== end)
      parts.push("fim " + (suggestedEnd < end ? "recua " : "avança ") +
        Math.abs(suggestedEnd - end) + "s");
    suggestions[clip.id] = HandballPostgameSync.normalizeLocalAnalysisSuggestion({
      clipId: clip.id, runId,
      status: clip.status === "confirmado" ? "medicao" : "proposta",
      currentStartSeconds: start, currentEndSeconds: end,
      suggestedStartSeconds: suggestedStart, suggestedEndSeconds: suggestedEnd,
      deltaStartSeconds: suggestedStart - start,
      deltaEndSeconds: suggestedEnd - end,
      confidence, score, evidence,
      reason: "Sugestão local: " + parts.join(" e ") + " (" +
        evidence.map(e => e.label).join("; ") + "). Só aplica se confirmares.",
      createdAt: now, updatedAt: now
    });
  });
  return { suggestions, evaluations, clipsAnalyzed: selected.length };
}

// Medicao contra confirmados: referencia = janela confirmada por ti;
// base = janela automatica original. Correcção evitada = base fora da
// tolerancia e sugestao dentro; regressao = o contrario.
export function measureSuggestions(clips, evaluations, options = {}) {
  const tolerance = Math.max(0, Math.min(10,
    Math.round(num(options.toleranceSeconds) ?? 1)));
  const byId = clips || {};
  const allConfirmed = (evaluations || []).filter(e =>
    byId[e.clipId] && byId[e.clipId].status === "confirmado");
  // Proveniencia: janela confirmada aplicando sugestao automatica nao e
  // referencia independente; fora da medicao (contada a parte).
  const confirmed = allConfirmed.filter(e => {
    const provenance = byId[e.clipId].correctionProvenance || {};
    return provenance.inicio !== "analise-local" && provenance.inicio !== "nvidia" &&
      provenance.fim !== "analise-local" && provenance.fim !== "nvidia";
  });
  const excludedProvenance = allConfirmed.length - confirmed.length;
  let baselineWithin = 0, suggestedWithin = 0, correctionsAvoided = 0;
  let regressions = 0, improved = 0, worsened = 0, withSuggestion = 0;
  const baseStart = [], baseEnd = [], baseTotal = [];
  const sugStart = [], sugEnd = [], sugTotal = [], improvements = [];
  confirmed.forEach(evaluation => {
    const clip = byId[evaluation.clipId];
    const refStart = Math.round(clip.startSeconds);
    const refEnd = Math.round(clip.endSeconds);
    const baseS = num(clip.originalStartSeconds) ?? refStart;
    const baseE = num(clip.originalEndSeconds) ?? refEnd;
    const bS = Math.abs(baseS - refStart), bE = Math.abs(baseE - refEnd);
    const sS = Math.abs(evaluation.suggestedStartSeconds - refStart);
    const sE = Math.abs(evaluation.suggestedEndSeconds - refEnd);
    baseStart.push(bS); baseEnd.push(bE); baseTotal.push(bS + bE);
    sugStart.push(sS); sugEnd.push(sE); sugTotal.push(sS + sE);
    improvements.push((bS + bE) - (sS + sE));
    const baseOk = bS <= tolerance && bE <= tolerance;
    const sugOk = sS <= tolerance && sE <= tolerance;
    if (baseOk) baselineWithin++;
    if (sugOk) suggestedWithin++;
    if (!baseOk && sugOk) correctionsAvoided++;
    if (baseOk && !sugOk) regressions++;
    if (evaluation.changed) withSuggestion++;
    if (sS + sE < bS + bE) improved++;
    else if (sS + sE > bS + bE) worsened++;
  });
  const avg = values => values.length ? round1(mean(values)) : null;
  return {
    excludedProvenance,
    // Conjunto exacto medido (confirmados independentes): a comparacao
    // Nvidia/local so e valida sobre a interseccao destes IDs.
    clipIds: confirmed.map(e => e.clipId).sort(),
    confirmed: confirmed.length,
    evaluated: confirmed.length,
    withSuggestion,
    toleranceSeconds: tolerance,
    baselineWithinTolerance: baselineWithin,
    suggestedWithinTolerance: suggestedWithin,
    correctionsAvoided, regressions, improved, worsened,
    baselineMeanAbsStart: avg(baseStart),
    baselineMeanAbsEnd: avg(baseEnd),
    baselineMeanAbsTotal: avg(baseTotal),
    suggestedMeanAbsStart: avg(sugStart),
    suggestedMeanAbsEnd: avg(sugEnd),
    suggestedMeanAbsTotal: avg(sugTotal),
    meanImprovementSeconds: avg(improvements)
  };
}

// Aplicar e SEMPRE explicito: so IDs pedidos, so cortes por rever, so
// sugestoes em estado proposta. Confirmados/rejeitados/ignorados ficam
// intactos. Guardar a correccao confirma o corte (etapa 5).
export function applyLocalAnalysisSuggestions(clips, suggestions, ids, options = {}) {
  const wanted = new Set((ids || []).map(String));
  const now = options.now || new Date().toISOString();
  let nextClips = { ...(clips || {}) };
  const nextSuggestions = clone(suggestions || {});
  const applied = [], skipped = [], skippedReasons = {};
  wanted.forEach(clipId => {
    const clip = nextClips[clipId];
    const suggestion = nextSuggestions[clipId];
    if (!clip || !suggestion || suggestion.status !== "proposta" ||
        clip.status !== "proposto") {
      skipped.push(clipId);
      skippedReasons[clipId] = "nao-aplicavel";
      return;
    }
    // Sugestao obsoleta: a janela do corte mudou depois da analise.
    // Aplicar por cima apagaria a correccao mais recente; recusar.
    if (Math.round(clip.startSeconds) !== suggestion.currentStartSeconds ||
        Math.round(clip.endSeconds) !== suggestion.currentEndSeconds) {
      skipped.push(clipId);
      skippedReasons[clipId] = "obsoleta";
      return;
    }
    const result = HandballClipReview.correctClipInMap(nextClips, clipId, {
      startSeconds: suggestion.suggestedStartSeconds,
      endSeconds: suggestion.suggestedEndSeconds
    }, { now, provenance: options.provenance || "analise-local" });
    if (!result.ok) {
      skipped.push(clipId);
      skippedReasons[clipId] = "invalida";
      return;
    }
    nextClips = result.clips;
    nextSuggestions[clipId] = { ...suggestion, status: "aplicada",
      appliedAt: now, updatedAt: now };
    applied.push(clipId);
  });
  return { clips: nextClips, suggestions: nextSuggestions, applied, skipped,
    skippedReasons };
}

export function ignoreLocalAnalysisSuggestions(suggestions, ids, options = {}) {
  const wanted = new Set((ids || []).map(String));
  const now = options.now || new Date().toISOString();
  const next = clone(suggestions || {});
  let ignored = 0;
  wanted.forEach(clipId => {
    if (next[clipId] && next[clipId].status === "proposta") {
      next[clipId] = { ...next[clipId], status: "ignorada", updatedAt: now };
      ignored++;
    }
  });
  return { suggestions: next, ignored };
}

// FFT radix-2 pequena para tonalidade da buzina a partir de PCM mono.
// Sem biblioteca externa e sem enviar audio: corre no Mac sobre o MP4.
function fftMagnitudes(input) {
  const n = input.length;
  const real = Float64Array.from(input);
  const imag = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = -2 * Math.PI / size;
    const wr = Math.cos(angle), wi = Math.sin(angle);
    for (let i = 0; i < n; i += size) {
      let cwr = 1, cwi = 0;
      for (let j = 0; j < size / 2; j++) {
        const ur = real[i + j], ui = imag[i + j];
        const vr = real[i + j + size / 2] * cwr - imag[i + j + size / 2] * cwi;
        const vi = real[i + j + size / 2] * cwi + imag[i + j + size / 2] * cwr;
        real[i + j] = ur + vr;
        imag[i + j] = ui + vi;
        real[i + j + size / 2] = ur - vr;
        imag[i + j + size / 2] = ui - vi;
        const nextWr = cwr * wr - cwi * wi;
        cwi = cwr * wi + cwi * wr;
        cwr = nextWr;
      }
    }
  }
  const out = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++)
    out[i] = Math.hypot(real[i], imag[i]);
  return out;
}

// channelData: Float32Array mono ja descodificado no Mac. Devolve RMS,
// pico, razao tonal e frequencia dominante por janela curta.
export function audioFrameFeatures(channelData, sampleRate, options = {}) {
  const data = channelData || new Float32Array(0);
  const rate = Math.max(4000, Math.round(num(sampleRate) || 16000));
  const hopSeconds = num(options.hopSeconds) || 0.25;
  const hop = Math.max(256, Math.round(rate * hopSeconds));
  const frameSize = 2048;
  const out = [];
  for (let start = 0; start + 256 <= data.length; start += hop) {
    const end = Math.min(data.length, start + hop);
    let sum = 0, peak = 0;
    for (let i = start; i < end; i++) {
      const value = data[i] || 0;
      sum += value * value;
      peak = Math.max(peak, Math.abs(value));
    }
    const rms = Math.sqrt(sum / Math.max(1, end - start));
    let tonalRatio = null, dominantFrequency = null;
    if (rms > 0.01 && start + frameSize <= data.length) {
      const frame = new Float64Array(frameSize);
      for (let i = 0; i < frameSize; i++) {
        const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (frameSize - 1));
        frame[i] = (data[start + i] || 0) * window;
      }
      const magnitudes = fftMagnitudes(frame);
      const minBin = Math.max(1, Math.floor(400 * frameSize / rate));
      const maxBin = Math.min(magnitudes.length - 1,
        Math.ceil(6000 * frameSize / rate));
      let total = 0, best = 0, bestBin = minBin;
      for (let bin = minBin; bin <= maxBin; bin++) {
        const energy = magnitudes[bin] * magnitudes[bin];
        total += energy;
        if (energy > best) { best = energy; bestBin = bin; }
      }
      if (total > 0) {
        tonalRatio = round3(clamp01(best / total));
        dominantFrequency = Math.round(bestBin * rate / frameSize);
      }
    }
    out.push({
      t: round3((num(options.startSecond) || 0) + start / rate),
      audioRms: round3(rms),
      audioPeak: round3(peak),
      tonalRatio, dominantFrequency
    });
  }
  return out;
}

export function localAnalysisSummary(metadata) {
  const analysis = HandballPostgameSync.normalizeLocalAnalysis(metadata);
  const suggestions = Object.values(analysis.suggestions);
  const lastRun = analysis.runs[analysis.runs.length - 1] || null;
  return {
    runs: analysis.runs.length,
    lastRun,
    proposed: suggestions.filter(s => s.status === "proposta").length,
    applied: suggestions.filter(s => s.status === "aplicada").length,
    ignored: suggestions.filter(s => s.status === "ignorada").length,
    measurement: lastRun ? lastRun.measurement : null
  };
}

export const HandballLocalAnalysis = Object.freeze({
  LOCAL_ANALYSIS_SCOPES, LOCAL_ANALYSIS_LIMITS,
  normalizeSignalSamples, detectSignalEvents, analysisClips,
  buildAnalysisPlan, audioWindowsForClips, analysisCoverage,
  suggestClipWindows, measureSuggestions,
  applyLocalAnalysisSuggestions, ignoreLocalAnalysisSuggestions,
  audioFrameFeatures, localAnalysisSummary
});
