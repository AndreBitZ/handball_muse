import { semAcentos } from "./01-utils-xg.mjs?v=v8.160.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.160.0";
import { HandballClipConsultation } from "./27-consulta-cortes.mjs?v=v8.160.0";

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

export function timestampsFileName(game, ext) {
  return "timestamps_" + gameSlug(game) + "." + (ext === "csv" ? "csv" : "json");
}

export function buildExportPlan(game, metadata, options = {}) {
  const scope = EXPORT_SCOPES.some(s => s.key === options.scope)
    ? options.scope : "confirmados";
  const category = HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES
    .some(c => c.key === options.category) ? options.category : "";
  const warnings = [], seen = new Set(), items = [];
  const candidates = Object.values(metadata?.clips || {})
    .filter(clip => clip && clip.id && !seen.has(clip.id) && seen.add(clip.id))
    .filter(clip => !category || (clip.categories || []).includes(category));
  candidates.forEach(clip => {
    const start = Math.max(0, Math.round(Number(clip.startSeconds) || 0));
    const end = Math.round(Number(clip.endSeconds) || 0);
    if (clip.status !== "rejeitado" && !(end > start))
      warnings.push("Corte " + clip.id + " fora: janela inválida (" +
        start + "s–" + end + "s).");
  });
  HandballClipConsultation.uniqueConsultationClips(
      candidates.filter(clip => scopeAllows(scope, clip))
        .sort((a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id)))
    .map(group => group.clip)
    .sort((a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id))
    .forEach(clip => {
      const start = Math.max(0, Math.round(Number(clip.startSeconds) || 0));
      const end = Math.round(Number(clip.endSeconds) || 0);
      if (!(end > start)) {
        warnings.push("Corte " + clip.id + " fora: janela inválida (" +
          start + "s–" + end + "s).");
        return;
      }
      items.push({ clip, startSeconds: start, endSeconds: end,
        durationSeconds: end - start, order: items.length + 1 });
    });
  return { scope, category, items, warnings,
    totalDurationSeconds: items.reduce((n, i) => n + i.durationSeconds, 0),
    timestampsJsonName: timestampsFileName(game, "json"),
    timestampsCsvName: timestampsFileName(game, "csv") };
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
        clipId: c.id,
        status: c.status,
        categories: [...(c.categories || [])],
        part: c.part ?? null,
        startSeconds: item.startSeconds,
        endSeconds: item.endSeconds,
        durationSeconds: item.durationSeconds,
        ...Object.fromEntries(["gameStartSeconds","gameEndSeconds",
          "eventGameSecond","eventRealSecond","realStartSeconds",
          "realEndSeconds","realDurationSeconds","mapMode",
          "mapConfidence"].map(k => [k, c[k] ?? null])),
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
  const head = "ordem,corte_id,estado,categorias,parte,inicio_s,fim_s," +
    "duracao_s,inicio_video,fim_video,jogo_inicio_s,jogo_fim_s,real_inicio_s,real_fim_s,real_duracao_s,mapeamento,confianca_mapeamento,youtube,equipa,defende,numero,jogadora," +
    "resultado,desfecho,tipo,zona,situacao,sistema,jogada_id,jogada_variante_id," +
    "jogada,jogada_fase,jogada_sistema,jogada_equipa,xg,xg_remates,confianca\n";
  const body = (manifest.clips || []).map(c => [
    c.order, c.clipId, c.status, (c.categories || []).join("|"),
    c.part ?? "", c.startSeconds, c.endSeconds, c.durationSeconds,
    exportClock(c.startSeconds), exportClock(c.endSeconds),
    c.gameStartSeconds ?? "", c.gameEndSeconds ?? "",
    c.realStartSeconds ?? "", c.realEndSeconds ?? "",
    c.realDurationSeconds ?? "", c.mapMode || "",
    c.mapConfidence || "", c.youtubeUrl || "",
    c.teamName, c.defendingTeamName, c.athlete?.numero ?? "",
    c.athlete?.nome || "", c.result, c.outcome, c.type, c.zone,
    c.situation, c.system, c.playId || "", c.playVariantId || "",
    c.playLabel || "", c.playPhase || "", c.playSystem || "", c.playTeam || "",
    c.xg ?? "", c.xgShots ?? "", c.confidence || ""
  ].map(csvField).join(",")).join("\n");
  return head + body + (body ? "\n" : "");
}

export const HandballClipExport = Object.freeze({
  EXPORT_SCOPES, exportSlug, exportClock, timestampsFileName,
  buildExportPlan, timestampsManifest, timestampsCsv
});
