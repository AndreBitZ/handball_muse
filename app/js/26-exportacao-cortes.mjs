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
import { semAcentos } from "./01-utils-xg.mjs?v=v8.59.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.59.0";

export const EXPORT_SCOPES = Object.freeze([
  { key: "confirmados", label: "Só confirmados" },
  { key: "ativos", label: "Activos (por rever + confirmados)" },
  { key: "todos", label: "Todos excepto rejeitados" }
]);
const scopeAllows = (scope, clip) =>
  scope === "confirmados" ? clip.status === "confirmado"
    : clip.status !== "rejeitado"; // ativos/todos: rejeitado nunca exporta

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
  Object.values(metadata?.clips || {})
    .filter(clip => clip && clip.id && !seen.has(clip.id) && seen.add(clip.id))
    .filter(clip => scopeAllows(scope, clip))
    .filter(clip => !category || (clip.categories || []).includes(category))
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
  const bytesPerSecond = sourceSize && duration ? sourceSize / duration : null;
  return {
    scope, category, items, warnings,
    totalDurationSeconds,
    // Gravacao no browser e em tempo real: exportar N segundos de cortes
    // demora cerca de N segundos, mais os saltos entre cortes.
    estimatedSeconds: totalDurationSeconds,
    estimatedBytes: bytesPerSecond
      ? Math.round(bytesPerSecond * totalDurationSeconds) : null,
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
  if (plan.estimatedBytes != null && plan.estimatedBytes > EXPORT_LIMITS.blockBytes)
    blockers.push("Estimativa acima de 1,5 GB em memória: exporta por categorias ou menos cortes de cada vez.");
  else if (plan.estimatedBytes != null && plan.estimatedBytes > EXPORT_LIMITS.warnBytes)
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
          ? HandballPostgameSync.youtubeTimestampUrl(meta.videoUrl, item.startSeconds)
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
    "resultado,desfecho,tipo,zona,situacao,sistema,xg,xg_remates,confianca\n";
  const body = (manifest.clips || []).map(c => [
    c.order, c.fileName, c.clipId, c.status, (c.categories || []).join("|"),
    c.part ?? "", c.startSeconds, c.endSeconds, c.durationSeconds,
    exportClock(c.startSeconds), exportClock(c.endSeconds), c.youtubeUrl || "",
    c.teamName, c.defendingTeamName, c.athlete?.numero ?? "",
    c.athlete?.nome || "", c.result, c.outcome, c.type, c.zone,
    c.situation, c.system, c.xg ?? "", c.xgShots ?? "", c.confidence || ""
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
  let doneSeconds = 0, cancelled = false;
  const emit = (phase, item, itemFraction) => {
    if (typeof options.onProgress !== "function") return;
    const elapsed = doneSeconds +
      (item ? (item.durationSeconds || 0) * Math.min(1, Math.max(0, itemFraction || 0)) : 0);
    options.onProgress({
      phase, item: item || null,
      index: done.length + failed.length,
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
      failed.push({ item, error: String(error?.message || error) });
      if (options.stopOnError) break;
    }
    doneSeconds += item.durationSeconds || 0;
    emit("item-feito", item, 1);
  }
  const summary = {
    total: list.length, done: done.length, failed: failed.length,
    cancelled,
    status: cancelled ? "cancelado" : failed.length
      ? (done.length ? "parcial" : "falhou") : "concluido"
  };
  emit("fim", null, 1);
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
    clipIds: plan.items.map(i => i.clip.id),
    files: queueResult.done.map(d => d.result?.fileName || d.item.fileName)
      .filter(Boolean),
    trainingFile: mode === "treino" && queueResult.done.length
      ? plan.trainingFileName : "",
    timestampsFile: plan.timestampsJsonName,
    totalClips: plan.items.length,
    exportedClips: queueResult.summary.done,
    failedClips: queueResult.failed.map(f => ({
      clipId: f.item.clip?.id || f.item.id || "", error: String(f.error).slice(0, 160)
    })),
    totalDurationSeconds: plan.totalDurationSeconds,
    exportedAt: now, updatedAt: now, deviceRole: "postgame"
  };
}

export const HandballClipExport = Object.freeze({
  EXPORT_SCOPES, EXPORT_LIMITS, exportSlug, exportClock,
  clipExportFileName, trainingExportFileName, timestampsFileName,
  buildExportPlan, assessExportPlan, timestampsManifest, timestampsCsv,
  runExportQueue, buildExportRecord
});
