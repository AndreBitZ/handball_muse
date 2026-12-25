// handball_muse modulo 26-exportacao-cortes.mjs - etapa 6 pos-jogo.
// Modulo PURO: plano de exportacao de cortes a partir do MP4 local do Mac,
// nomes de ficheiro sem acentos, manifesto de timestamps (JSON/CSV),
// avaliacao de memoria/tempo e fila sequencial com progresso/cancelamento.
// Sem DOM, sem rede, sem dados de equipas embutidos. O motor de gravacao
// (MediaRecorder no Safari do Mac) vive no modulo 07; aqui o exportador e
// injectado, o que permite testes com exportador simulado.
//
// Regras (decisoes 20-21 dez 2026):
// - Cortes MP4 individuais e lista completa de treino exportam-se no Mac a
//   partir do MP4 local. O video nunca vai para a Drive.
// - Sincronizam-se so metadados: timestamps dos cortes e registo da
//   exportacao (nomes de ficheiros, nunca blob/caminho local). O iPad
//   recebe os timestamps e abre o YouTube nao listado em cada corte.
// - Nomes de ficheiro e de atletas sem acentos nem letras especiais.
import { semAcentos } from "./01-utils-xg.mjs?v=v8.121.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.121.0";
import { HandballClipConsultation } from "./27-consulta-cortes.mjs?v=v8.121.0";

export const EXPORT_SCOPES = Object.freeze([
  { key: "confirmados", label: "Só confirmados" },
  { key: "ativos", label: "Activos (por rever + confirmados)" },
  { key: "todos", label: "Todos excepto rejeitados" }
]);
const scopeAllows = (scope, clip) =>
  HandballClipConsultation.isSupportedConsultationClip(clip) &&
  (scope === "confirmados" ? clip.status === "confirmado"
    : clip.status !== "rejeitado"); // ativos/todos: rejeitado nunca exporta

export function exportSlug(value, max = 48) {
  return semAcentos(String(value || "")).toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max)
    .replace(/-+$/g, "");
}
const pad2 = n => String(n).padStart(2, "0");
export function exportClock(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return (h ? h + "h" + pad2(m) + "m" : pad2(m) + "m") + pad2(s % 60) + "s";
}
const personSlug = person => {
  if (!person) return "";
  const name = exportSlug(person.nome, 32);
  const num = person.numero == null ? "" : pad2(person.numero);
  return [num, name].filter(Boolean).join("-");
};
const gameSlug = game => {
  const date = String(game?.date || "").replace(/[^0-9-]/g, "") || "sem-data";
  const teams = [exportSlug(game?.teamName, 24), exportSlug(game?.oppName, 24)]
    .filter(Boolean).join("-vs-") || "jogo";
  return date + "_" + teams;
};

export function clipExportFileName(game, clip, order) {
  const parts = [
    String(order).padStart(3, "0"),
    gameSlug(game),
    exportSlug((clip.categories || [])[0] || clip.kind || "corte", 20),
    personSlug(clip.athlete),
    exportClock(clip.startSeconds) + "-" + exportClock(clip.endSeconds)
  ].filter(Boolean);
  return parts.join("_") + ".mp4";
}
export function trainingExportFileName(game, scope, category) {
  return ["lista-treino", gameSlug(game), exportSlug(scope, 16),
    exportSlug(category, 20)].filter(Boolean).join("_") + ".mp4";
}
export function timestampsFileName(game, ext) {
  return "timestamps_" + gameSlug(game) + "." + (ext === "csv" ? "csv" : "json");
}

// Plano: valida janelas contra a duracao conhecida do MP4, deduplica,
// ordena por inicio e nomeia ficheiros unicos. Corte fora do video ou com
// janela invalida fica fora com aviso, nunca com tempo inventado.
export function buildExportPlan(game, metadata, options = {}) {
  const scope = EXPORT_SCOPES.some(s => s.key === options.scope)
    ? options.scope : "confirmados";
  const category = HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES
    .some(c => c.key === options.category) ? options.category : "";
  const duration = metadata?.localMp4?.durationSeconds == null
    ? null : Number(metadata.localMp4.durationSeconds);
  const warnings = [];
  const seen = new Set();
  const items = [];
  HandballClipConsultation.uniqueConsultationClips(
      Object.values(metadata?.clips || {})
        .filter(clip => clip && clip.id && !seen.has(clip.id) && seen.add(clip.id))
        .filter(clip => scopeAllows(scope, clip))
        .filter(clip => !category || (clip.categories || []).includes(category))
        .sort((a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id)))
    .map(group => group.clip)
    .sort((a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id))
    .forEach(clip => {
      const start = Math.max(0, Math.round(Number(clip.startSeconds) || 0));
      let end = Math.round(Number(clip.endSeconds) || 0);
      if (!(end > start)) {
        warnings.push("Corte " + clip.id + " fora: janela inválida (" +
          start + "s–" + end + "s).");
        return;
      }
      if (duration != null && start >= duration) {
        warnings.push("Corte " + clip.id + " fora: começa aos " + start +
          "s, depois do fim do MP4 (" + duration + "s). Confirma offsets/calibração.");
        return;
      }
      if (duration != null && end > duration) {
        warnings.push("Corte " + clip.id + ": fim cortado para o fim do MP4 (" +
          duration + "s).");
        end = duration;
      }
      items.push({ clip, startSeconds: start, endSeconds: end,
        durationSeconds: end - start });
    });
  const usedNames = new Set();
  items.forEach((item, i) => {
    item.order = i + 1;
    let name = clipExportFileName(game, item.clip, item.order);
    if (usedNames.has(name)) name = name.replace(/\.mp4$/, "-" + item.order + ".mp4");
    usedNames.add(name);
    item.fileName = name;
  });
  const totalDurationSeconds = items.reduce((n, i) => n + i.durationSeconds, 0);
  const sourceSize = metadata?.localMp4?.size == null
    ? null : Number(metadata.localMp4.size);
  const sourceBytesPerSecond = sourceSize && duration ? sourceSize / duration : null;
  const encoding = exportEncodingProfile({
    width: metadata?.localMp4?.width, height: metadata?.localMp4?.height,
    sourceBitsPerSecond: sourceBytesPerSecond ? sourceBytesPerSecond * 8 : null});
  // Estimativa pelo perfil real de gravacao (+15% de contentor/chunks),
  // nao so pela taxa da fonte: regravar pode sair maior que a fonte.
  const bytesPerSecond = Math.max(sourceBytesPerSecond || 0,
    encoding.totalBitsPerSecond / 8 * 1.15);
  return {
    scope, category, items, warnings,
    totalDurationSeconds,
    // Gravacao no browser e em tempo real: exportar N segundos de cortes
    // demora cerca de N segundos, mais os saltos entre cortes.
    estimatedSeconds: totalDurationSeconds,
    estimatedBytes: Math.round(bytesPerSecond * totalDurationSeconds),
    estimatedBytesMin: Math.round(bytesPerSecond * 0.65 * totalDurationSeconds),
    estimatedBytesMax: Math.round(bytesPerSecond * 1.6 * totalDurationSeconds),
    encoding,
    trainingFileName: trainingExportFileName(game, scope, category),
    timestampsJsonName: timestampsFileName(game, "json"),
    timestampsCsvName: timestampsFileName(game, "csv")
  };
}

// Memoria Safari/Mac: cada ficheiro nasce de chunks em memoria. Fila
// sequencial, um corte de cada vez, libertar blob logo apos descarregar.
// Bloqueia o que quase de certeza rebenta a aba; avisa o resto.
export const EXPORT_LIMITS = Object.freeze({
  maxClipSeconds: 900,          // 15 min por corte individual
  maxTrainingSeconds: 7200,     // 2 h de lista completa
  warnBytes: 500 * 1024 * 1024,
  blockBytes: 1536 * 1024 * 1024
});
export function assessExportPlan(plan, mode) {
  const blockers = [], warnings = [...(plan?.warnings || [])];
  const items = plan?.items || [];
  if (!items.length)
    blockers.push("Sem cortes para exportar neste âmbito. Gera e confirma cortes primeiro (etapas 4–5).");
  if (mode === "individual") {
    const big = items.filter(i => i.durationSeconds > EXPORT_LIMITS.maxClipSeconds);
    if (big.length)
      blockers.push(big.length + " corte(s) com mais de 15 min: corrige a janela na revisão antes de exportar, para não rebentar a memória do Safari.");
  }
  if (mode === "treino" && plan.totalDurationSeconds > EXPORT_LIMITS.maxTrainingSeconds)
    blockers.push("Lista completa com mais de 2 h de cortes: reduz o âmbito ou a categoria. A gravação é em tempo real e o ficheiro nasce em memória.");
  if ((plan.estimatedBytesMax ?? plan.estimatedBytes) != null &&
      (plan.estimatedBytesMax ?? plan.estimatedBytes) > EXPORT_LIMITS.blockBytes)
    blockers.push("Estimativa acima de 1,5 GB em memória: exporta por categorias ou menos cortes de cada vez.");
  else if ((plan.estimatedBytesMax ?? plan.estimatedBytes) != null &&
      (plan.estimatedBytesMax ?? plan.estimatedBytes) > EXPORT_LIMITS.warnBytes)
    warnings.push("Estimativa acima de 500 MB: mantém o Mac ligado à corrente, não feches a aba e descarrega cada ficheiro logo que ficar pronto.");
  if (plan.totalDurationSeconds > 1800)
    warnings.push("Gravação em tempo real: cerca de " +
      Math.ceil(plan.totalDurationSeconds / 60) + " min de exportação. Podes cancelar a meio; os ficheiros já prontos ficam.");
  return { ok: blockers.length === 0, blockers, warnings };
}

const cleanPerson = person => person ? {
  numero: person.numero ?? null,
  nome: semAcentos(String(person.nome || ""))
} : null; // sem CIPA: identificador oculto nunca sai em exportacao

export function timestampsManifest(game, metadata, plan, options = {}) {
  const meta = metadata || {};
  return {
    schema: "handball_muse_cortes",
    version: 1,
    exportedAt: options.exportedAt || new Date().toISOString(),
    scope: plan.scope,
    category: plan.category || null,
    game: {
      id: game?.id || null,
      date: game?.date || null,
      teamName: semAcentos(String(game?.teamName || "")),
      oppName: semAcentos(String(game?.oppName || "")),
      escalao: game?.escalao || null
    },
    youtube: meta.videoUrl ? {
      url: meta.videoUrl, videoId: meta.videoId || null,
      playlistId: meta.playlistId || null,
      offsets: { 1: meta.videoOffsets?.[1] ?? 0, 2: meta.videoOffsets?.[2] ?? 0 }
    } : null,
    totalClips: plan.items.length,
    totalDurationSeconds: plan.totalDurationSeconds,
    clips: plan.items.map(item => {
      const c = item.clip;
      return {
        order: item.order,
        fileName: item.fileName,
        clipId: c.id,
        status: c.status,
        categories: [...(c.categories || [])],
        part: c.part ?? null,
        startSeconds: item.startSeconds,
        endSeconds: item.endSeconds,
        durationSeconds: item.durationSeconds,
        youtubeUrl: meta.videoUrl
          ? HandballPostgameSync.hostedVideoTimestampUrl(meta.videoUrl, item.startSeconds)
          : null,
        label: semAcentos(String(c.label || "")),
        teamName: semAcentos(String(c.teamName || "")),
        defendingTeamName: semAcentos(String(c.defendingTeamName || "")),
        athlete: cleanPerson(c.athlete),
        counterpart: cleanPerson(c.counterpart),
        result: c.result || "", outcome: semAcentos(String(c.outcome || "")),
        type: semAcentos(String(c.type || "")), zone: semAcentos(String(c.zone || "")),
        situation: semAcentos(String(c.situation || "")),
        system: c.system || "",
        playId: c.playId || null, playVariantId: c.playVariantId || null,
        playLabel: semAcentos(String(c.playLabel || "")),
        playPhase: c.playPhase || "", playSystem: c.playSystem || "",
        playTeam: semAcentos(String(c.playTeam || "")),
        xg: c.xg ?? null, xgShots: c.xgShots ?? null,
        confidence: c.confidence || null
      };
    })
  };
}

const csvField = value => {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let s = String(value);
  if (/^\s*[=+\-@|%]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function timestampsCsv(manifest) {
  const head = "ordem,ficheiro,corte_id,estado,categorias,parte,inicio_s,fim_s," +
    "duracao_s,inicio_video,fim_video,youtube,equipa,defende,numero,jogadora," +
    "resultado,desfecho,tipo,zona,situacao,sistema,jogada_id,jogada_variante_id," +
    "jogada,jogada_fase,jogada_sistema,jogada_equipa,xg,xg_remates,confianca\n";
  const body = (manifest.clips || []).map(c => [
    c.order, c.fileName, c.clipId, c.status, (c.categories || []).join("|"),
    c.part ?? "", c.startSeconds, c.endSeconds, c.durationSeconds,
    exportClock(c.startSeconds), exportClock(c.endSeconds), c.youtubeUrl || "",
    c.teamName, c.defendingTeamName, c.athlete?.numero ?? "",
    c.athlete?.nome || "", c.result, c.outcome, c.type, c.zone,
    c.situation, c.system, c.playId || "", c.playVariantId || "",
    c.playLabel || "", c.playPhase || "", c.playSystem || "", c.playTeam || "",
    c.xg ?? "", c.xgShots ?? "", c.confidence || ""
  ].map(csvField).join(",")).join("\n");
  return head + body + (body ? "\n" : "");
}

// Fila sequencial: um item de cada vez (memoria), progresso por item e
// dentro do item, cancelamento via AbortSignal, erro num corte nao mata
// os seguintes. exporter(item, {signal, onItemProgress}) -> resultado.
export async function runExportQueue(items, exporter, options = {}) {
  const list = items || [];
  const totalSeconds = list.reduce((n, i) => n + (i.durationSeconds || 0), 0);
  const done = [], failed = [];
  let doneSeconds = 0, cancelled = false, stoppedReason = "";
  let lastErrorText = "", repeatedErrors = 0;
  const emit = (phase, item, itemFraction) => {
    if (typeof options.onProgress !== "function") return;
    const elapsed = doneSeconds +
      (item ? (item.durationSeconds || 0) * Math.min(1, Math.max(0, itemFraction || 0)) : 0);
    options.onProgress({
      phase, item: item || null,
      index: Math.min(list.length, done.length + failed.length +
        (phase === "item" ? 1 : 0)),
      total: list.length,
      fraction: totalSeconds ? Math.min(1, elapsed / totalSeconds) : 1,
      doneSeconds: Math.round(elapsed), totalSeconds
    });
  };
  emit("inicio", null, 0);
  for (const item of list) {
    if (options.signal?.aborted) { cancelled = true; break; }
    emit("item", item, 0);
    try {
      const result = await exporter(item, {
        signal: options.signal,
        onItemProgress: f => emit("item", item, f)
      });
      done.push({ item, result });
    } catch (error) {
      if (options.signal?.aborted || error?.name === "AbortError") {
        cancelled = true;
        break;
      }
      const errorText = String(error?.message || error);
      failed.push({ item, error: errorText });
      // Falha sistematica (capacidade/codec/captura/verificacao) nao se
      // cura no corte seguinte: parar ja em vez de repetir corte a corte.
      // Tres falhas identicas seguidas tambem param a fila.
      repeatedErrors = errorText === lastErrorText ? repeatedErrors + 1 : 1;
      lastErrorText = errorText;
      if (isSystematicExportError(error)) {
        stoppedReason = "falha sistemática: " + errorText;
        break;
      }
      if (repeatedErrors >= 3) {
        stoppedReason = "três falhas idênticas seguidas: " + errorText;
        break;
      }
      if (options.stopOnError) break;
    }
    doneSeconds += item.durationSeconds || 0;
    emit("item-feito", item, 1);
  }
  const summary = {
    total: list.length, done: done.length, failed: failed.length,
    cancelled, stoppedReason,
    remaining: Math.max(0, list.length - done.length - failed.length),
    status: cancelled ? "cancelado" : failed.length
      ? (done.length ? "parcial" : "falhou") : "concluido"
  };
  emit("fim", null, cancelled || failed.length ? 0 : 1);
  return { done, failed, summary };
}

// Registo sincronizavel da exportacao: so nomes e metadados. E isto que o
// iPad recebe (com os timestamps dos cortes) para saber o que foi
// exportado no Mac, sem o video sair do Mac.
export function buildExportRecord(plan, mode, queueResult, options = {}) {
  const now = options.now || new Date().toISOString();
  return {
    id: options.id || ("exp-" + now.replace(/[^0-9]/g, "").slice(0, 14) +
      "-" + Math.random().toString(36).slice(2, 7)),
    mode: mode === "treino" ? "treino" : "individual",
    scope: plan.scope, category: plan.category || "",
    status: queueResult.summary.status,
    clipIds: mode === "treino"
      ? (queueResult.done.length ? plan.items.map(i => i.clip.id) : [])
      : queueResult.done.map(d => d.item.clip?.id).filter(Boolean),
    files: queueResult.done.map(d => d.result?.fileName || d.item.fileName)
      .filter(Boolean),
    exportedFiles: queueResult.done.length,
    trainingFile: mode === "treino" && queueResult.done.length
      ? plan.trainingFileName : "",
    timestampsFile: plan.timestampsJsonName,
    totalClips: plan.items.length,
    exportedClips: mode === "treino"
      ? (queueResult.done.length ? plan.items.length : 0)
      : queueResult.summary.done,
    failedClips: queueResult.failed.map(f => ({
      clipId: f.item.clip?.id || f.item.id || "", error: String(f.error).slice(0, 160)
    })),
    totalDurationSeconds: plan.totalDurationSeconds,
    route: options.route || queueResult.done.find(d => d.result?.route)?.result.route || "",
    verifiedClips: mode === "treino"
      ? (queueResult.done.some(d => d.result?.verification?.ok) ? plan.items.length : 0)
      : queueResult.done.filter(d => d.result?.verification?.ok).length,
    verificationWarnings: [...new Set(queueResult.done
      .flatMap(d => d.result?.verification?.warnings || []))].slice(0, 10),
    stoppedReason: queueResult.summary.stoppedReason || "",
    exportedAt: now, updatedAt: now, deviceRole: "postgame"
  };
}


// --- Motor de gravacao: capacidades, perfil e verificacao (puros) ---
// Safari nao implementa HTMLMediaElement.captureStream: a rota principal
// passa a ser canvas (frames desenhados) + WebAudio (audio do MP4 via
// MediaElementSource -> MediaStreamDestination), gravada com MediaRecorder
// em MP4 quando o browser o oferece. captureStream nativo fica como
// alternativa quando canvas/WebAudio faltam.
export const SYSTEMATIC_EXPORT_CODES = Object.freeze([
  "sem-media-recorder", "sem-mp4", "sem-captura", "sem-canvas",
  "sem-webaudio", "audio-suspenso", "sem-faixa-audio", "sem-faixa-video",
  "recorder-erro", "verificacao-falhou", "memoria-excedida",
  "fonte-sem-imagem", "fonte-divergente"
]);
export function exportError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.systematic = SYSTEMATIC_EXPORT_CODES.includes(code);
  return error;
}
export function isSystematicExportError(error) {
  return !!(error && (error.systematic === true ||
    SYSTEMATIC_EXPORT_CODES.includes(error.code)));
}
export function assessExportCapabilities(input = {}) {
  const caps = {
    mediaRecorder: !!input.mediaRecorder,
    mp4Mime: input.mp4Mime || "",
    videoCaptureStream: !!input.videoCaptureStream,
    canvasCaptureStream: !!input.canvasCaptureStream,
    canvas2d: !!input.canvas2d,
    webAudio: !!input.webAudio,
    mediaElementSource: !!input.mediaElementSource,
    mediaStreamDestination: !!input.mediaStreamDestination
  };
  const canvasRoute = caps.canvasCaptureStream && caps.canvas2d &&
    caps.webAudio && caps.mediaElementSource && caps.mediaStreamDestination;
  const blockers = [];
  if (!caps.mediaRecorder) blockers.push("sem MediaRecorder neste browser");
  if (!caps.mp4Mime) blockers.push("sem gravação MP4 neste browser");
  if (!canvasRoute && !caps.videoCaptureStream)
    blockers.push("sem canvas+WebAudio nem captureStream para capturar o MP4 local");
  const route = blockers.length ? ""
    : canvasRoute ? "canvas-webaudio" : "capture-stream";
  return {
    ok: blockers.length === 0, route, caps, blockers,
    label: route === "canvas-webaudio"
      ? "canvas + WebAudio (rota Safari, sem captureStream do vídeo)"
      : route === "capture-stream" ? "captureStream nativo do vídeo"
      : "indisponível: " + blockers.join("; ")
  };
}
const evenDimension = value => Math.max(2, Math.round(value / 2) * 2);
export function exportEncodingProfile(input = {}) {
  const srcW = Number(input.width) > 0 ? Number(input.width) : 1920;
  const srcH = Number(input.height) > 0 ? Number(input.height) : 1080;
  const scale = Math.min(1, 1920 / srcW, 1080 / srcH);
  const width = evenDimension(srcW * scale);
  const height = evenDimension(srcH * scale);
  const pixels = width * height;
  const target = pixels >= 1920 * 1080 * 0.9 ? 12000000
    : pixels >= 1280 * 720 * 0.9 ? 8000000
    : pixels >= 854 * 480 * 0.9 ? 4500000 : 2500000;
  const sourceBps = Number(input.sourceBitsPerSecond) > 0
    ? Number(input.sourceBitsPerSecond) : null;
  // Nao gravar muito acima da fonte: memoria sem qualidade extra.
  const videoBitsPerSecond = Math.round(sourceBps
    ? Math.min(target, Math.max(2500000, sourceBps * 0.95)) : target);
  const audioBitsPerSecond = 128000;
  return {
    width, height, fps: 30, videoBitsPerSecond, audioBitsPerSecond,
    totalBitsPerSecond: videoBitsPerSecond + audioBitsPerSecond
  };
}
// Verificacao do blob gravado antes de o dar como pronto: tamanho, tipo,
// duracao, resolucao, seek e frame desenhado sao obrigatorios; audio sem
// sinal detectado avisa (o corte pode ser silencioso) mas faixa de audio
// em falta na rota canvas+WebAudio e falha sistematica.
export function assessExportedClip(input = {}) {
  const errors = [], warnings = [];
  const expected = Number(input.expectedDurationSeconds) || 0;
  const duration = Number(input.durationSeconds);
  if (!(Number(input.blobSize) > 0)) errors.push("ficheiro vazio");
  if (!/^video\/mp4\b/.test(String(input.mimeType || "")))
    errors.push("tipo não é MP4 (" + (input.mimeType || "desconhecido") + ")");
  if (!(Number(input.width) > 0) || !(Number(input.height) > 0))
    errors.push("sem imagem/resolução no ficheiro gravado");
  if (input.expectedWidth && Number(input.width) > 0 &&
      Math.abs(Number(input.width) - input.expectedWidth) > 2)
    warnings.push("largura gravada " + input.width + " ≠ esperada " +
      input.expectedWidth);
  if (!Number.isFinite(duration) || duration <= 0)
    errors.push("duração ilegível no ficheiro gravado");
  else if (expected > 0 &&
      Math.abs(duration - expected) > Math.max(2.5, expected * 0.2))
    errors.push("duração gravada " + duration.toFixed(1) + "s ≠ esperada " +
      expected.toFixed(1) + "s");
  if (input.seekOk !== true) errors.push("seek dentro do ficheiro gravado falhou");
  if (input.frameDrawn !== true) errors.push("não foi possível desenhar um frame do ficheiro gravado");
  else if (input.frameUniform === true)
    errors.push("frame de verificação uniforme (imagem preta/parada)");
  if (input.audioTrack !== true)
    errors.push("faixa de áudio não confirmada no ficheiro gravado");
  else if (input.audioTrack === true && !(Number(input.audioPeak) > 0.0005))
    warnings.push("áudio sem sinal detectado neste corte (confirma se o MP4 tem som)");
  return {
    ok: errors.length === 0, errors, warnings,
    route: input.route || "",
    durationSeconds: Number.isFinite(duration) ? duration : null,
    width: Number(input.width) || null, height: Number(input.height) || null,
    audioTrack: input.audioTrack === true,
    audioPeak: Number(input.audioPeak) || 0
  };
}

export const HandballClipExport = Object.freeze({
  EXPORT_SCOPES, EXPORT_LIMITS, exportSlug, exportClock,
  clipExportFileName, trainingExportFileName, timestampsFileName,
  buildExportPlan, assessExportPlan, timestampsManifest, timestampsCsv,
  runExportQueue, buildExportRecord, SYSTEMATIC_EXPORT_CODES, exportError,
  isSystematicExportError, assessExportCapabilities, exportEncodingProfile,
  assessExportedClip
});
