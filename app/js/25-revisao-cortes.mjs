// handball_muse modulo 25-revisao-cortes.mjs - etapa 5 pos-jogo.
// Revisao manual SO depois dos cortes automaticos (etapa 4): confirmar em
// lote, corrigir inicio/fim/atleta/tipo/categorias, rejeitar, voltar a
// proposto e aprender padroes de margem das correccoes confirmadas.
// Modulo puro: sem DOM, sem rede, sem dados de equipas. Quem chama (Mac)
// grava no fragmento posjogo; o iPad apenas consulta os estados.
import { semAcentos } from "./01-utils-xg.mjs?v=v8.123.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.123.0";

export const CLIP_REVIEW_STATUSES = Object.freeze([
  { key: "proposto", label: "Por rever" },
  { key: "confirmado", label: "Confirmado" },
  { key: "rejeitado", label: "Rejeitado" }
]);
export const CLIP_TYPE_OPTIONS = Object.freeze([
  "", "Ponta", "Penetração", "Pivot", "9m", "CA 1ª", "CA 2ª", "CA 3ª", "7m", "BA"
]);

const clone = v => JSON.parse(JSON.stringify(v));
const nowIso = options => (options && options.now) || new Date().toISOString();
const cleanSecond = v => {
  if (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) return null;
  return Math.max(0, Math.round(Number(v)));
};
const personKey = p => p ? (p.cipa || ((p.numero ?? "") + "|" + (p.nome || ""))) : "";
const samePerson = (a, b) => personKey(a) === personKey(b);
const cleanPerson = raw => {
  if (!raw) return null;
  const numero = raw.numero == null || raw.numero === "" || !Number.isFinite(Number(raw.numero))
    ? null : Math.round(Number(raw.numero));
  const nome = semAcentos(String(raw.nome || raw.jogadora || "")).slice(0, 80);
  const cipa = raw.cipa ? String(raw.cipa).slice(0, 40) : null;
  return nome || numero !== null || cipa ? { numero, nome, cipa } : null;
};

export function clipStatusLabel(status) {
  const found = CLIP_REVIEW_STATUSES.find(s => s.key === status);
  return found ? found.label : "Por rever";
}
export function isReviewedClip(clip) {
  return !!clip && (clip.status === "confirmado" || clip.status === "rejeitado" ||
    clip.manualCorrection === true || !!clip.reviewedAt);
}

export function reviewSummary(clips) {
  const list = Object.values(clips || {});
  const proposed = list.filter(c => c.status === "proposto").length;
  const confirmed = list.filter(c => c.status === "confirmado").length;
  const rejected = list.filter(c => c.status === "rejeitado").length;
  const corrected = list.filter(c => c.manualCorrection).length;
  const reviewed = confirmed + rejected;
  return {
    total: list.length, proposed, confirmed, rejected, corrected, reviewed,
    reviewedPercent: list.length ? Math.round((reviewed / list.length) * 100) : 0
  };
}

// Muda o estado de um conjunto de cortes (lote). Por defeito so toca em
// propostos, para confirmar/rejeitar em lote nao reescrever ja revistos.
function setClipStatus(clips, ids, status, options = {}) {
  const at = nowIso(options);
  const wanted = new Set((ids || []).map(String));
  const out = {};
  let changed = 0;
  Object.values(clips || {}).forEach(clip => {
    if (!clip || !clip.id) return;
    const eligible = wanted.has(clip.id) &&
      (options.onlyProposed === false || clip.status === "proposto") &&
      clip.status !== status;
    if (!eligible) { out[clip.id] = clip; return; }
    out[clip.id] = {
      ...clone(clip), status,
      reviewedAt: status === "proposto" ? null : at,
      reviewedByRole: status === "proposto" ? null : "postgame",
      updatedAt: at, updatedByRole: "postgame"
    };
    changed++;
  });
  return { clips: out, changed, status };
}
export function confirmClips(clips, ids, options = {}) {
  return setClipStatus(clips, ids, "confirmado", options);
}
export function rejectClips(clips, ids, options = {}) {
  return setClipStatus(clips, ids, "rejeitado", options);
}
export function returnClipsToProposed(clips, ids, options = {}) {
  // Voltar a proposto nao apaga a correccao manual: regenerar continua sem
  // pisar (manualCorrection/reviewedAt protegem no merge da etapa 4).
  return setClipStatus(clips, ids, "proposto", { ...options, onlyProposed: false });
}

// Corrige um corte automatico. patch: {startSeconds,endSeconds,athlete,
// type,categories}. Guardar a correccao confirma o corte. O snapshot
// automatico original fica registado na primeira correccao.
export function correctClip(clip, patch = {}, options = {}) {
  if (!clip || !clip.id) return { ok: false, error: "Corte não encontrado." };
  const start = patch.startSeconds === undefined ? cleanSecond(clip.startSeconds)
    : cleanSecond(patch.startSeconds);
  const end = patch.endSeconds === undefined ? cleanSecond(clip.endSeconds)
    : cleanSecond(patch.endSeconds);
  if (start === null || end === null)
    return { ok: false, error: "Indica início e fim do corte em mm:ss." };
  if (end <= start)
    return { ok: false, error: "O fim do corte tem de ser depois do início." };
  if (end - start > 600)
    return { ok: false, error: "Janela absurda: corte com mais de 10 minutos. Corrige início/fim." };
  const eventSecond = cleanSecond(clip.videoEventSecond);
  if (eventSecond !== null && (start > eventSecond || end < eventSecond))
    return { ok: false, error: "A janela corrigida tem de conter o segundo do evento (" +
      eventSecond + "s no vídeo)." };
  const validCategories = new Set(
    HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(c => c.key));
  const categories = patch.categories === undefined ? [...(clip.categories || [])]
    : [...new Set((patch.categories || []).map(String).filter(k => validCategories.has(k)))];
  if (!categories.length)
    return { ok: false, error: "Escolhe pelo menos um tipo/lista para o corte." };
  const athlete = patch.athlete === undefined ? cleanPerson(clip.athlete)
    : cleanPerson(patch.athlete);
  const cleanTeam = v => v === "MinhaEquipa" || v === "Adversário" ? v : "";
  const athleteTeam = athlete
    ? cleanTeam(patch.athleteTeam === undefined ? clip.athleteTeam
        : patch.athleteTeam)
    : "";
  const type = patch.type === undefined ? String(clip.type || "")
    : String(patch.type || "").trim().slice(0, 60);

  const originalStart = cleanSecond(clip.originalStartSeconds) ?? cleanSecond(clip.startSeconds);
  const originalEnd = cleanSecond(clip.originalEndSeconds) ?? cleanSecond(clip.endSeconds);
  const originalMarginBefore = cleanSecond(clip.originalMarginBefore) ??
    cleanSecond(clip.marginBefore);
  const originalMarginAfter = cleanSecond(clip.originalMarginAfter) ??
    cleanSecond(clip.marginAfter);
  const correctedFields = new Set(clip.correctedFields || []);
  if (start !== originalStart) correctedFields.add("inicio"); else correctedFields.delete("inicio");
  if (end !== originalEnd) correctedFields.add("fim"); else correctedFields.delete("fim");
  const originalAthlete = clip.originalAthleteRecorded
    ? cleanPerson(clip.originalAthlete)
    : clip.manualCorrection ? cleanPerson(clip.originalAthlete)
    : cleanPerson(clip.athlete);
  const originalAthleteTeam = clip.originalAthleteRecorded
    ? cleanTeam(clip.originalAthleteTeam)
    : cleanTeam(clip.originalAthleteTeam ||
      (clip.manualCorrection ? "" : clip.athleteTeam));
  if (!samePerson(athlete, originalAthlete) ||
      athleteTeam !== originalAthleteTeam) correctedFields.add("atleta");
  else correctedFields.delete("atleta");
  const originalType = clip.originalTypeRecorded
    ? String(clip.originalType || "")
    : clip.originalType || (clip.manualCorrection ? "" : String(clip.type || ""));
  if (type !== originalType) correctedFields.add("tipo"); else correctedFields.delete("tipo");
  const originalCategories = clip.originalCategoriesRecorded
    ? [...(clip.originalCategories || [])]
    : (clip.originalCategories && clip.originalCategories.length)
      ? [...clip.originalCategories] : [...(clip.categories || [])];
  if (categories.slice().sort().join(",") !== originalCategories.slice().sort().join(","))
    correctedFields.add("categorias");
  else correctedFields.delete("categorias");

  // Prioridade 5: guardar sem mudar nada face ao corte actual ja
  // confirmado nao reescreve reviewedAt/updatedAt nem alimenta padroes,
  // mesmo que exista correccao anterior face ao snapshot automatico.
  if (clip.status === "confirmado" &&
      start === cleanSecond(clip.startSeconds) &&
      end === cleanSecond(clip.endSeconds) &&
      samePerson(athlete, cleanPerson(clip.athlete)) &&
      athleteTeam === cleanTeam(clip.athleteTeam) &&
      type === String(clip.type || "") &&
      categories.slice().sort().join(",") ===
        [...(clip.categories || [])].sort().join(","))
    return { ok: true, unchanged: true,
      clip: HandballPostgameSync.normalizeAutomaticClip(clone(clip), clip.gameId) };
  const at = nowIso(options);
  // Proveniencia por lado: so muda no lado cuja janela muda nesta
  // correccao; confirmar sem tocar na janela sugerida mantem a origem
  // automatica, e corrigir a mao depois passa esse lado a manual.
  const provenanceSource = ["manual", "analise-local", "nvidia"]
    .includes(options.provenance) ? options.provenance : "manual";
  const correctionProvenance = { ...(clip.correctionProvenance || {}) };
  if (start !== cleanSecond(clip.startSeconds))
    correctionProvenance.inicio = provenanceSource;
  if (end !== cleanSecond(clip.endSeconds))
    correctionProvenance.fim = provenanceSource;
  if (start === originalStart) delete correctionProvenance.inicio;
  if (end === originalEnd) delete correctionProvenance.fim;
  const rawMarginBefore = originalMarginBefore === null ? null
    : originalMarginBefore + (originalStart - start);
  const rawMarginAfter = originalMarginAfter === null ? null
    : originalMarginAfter + (end - originalEnd);
  const corrected = {
    ...clone(clip),
    startSeconds: start, endSeconds: end, athlete, athleteTeam,
    type, categories,
    // Margens efectivas depois da correccao, relativas a janela automatica.
    marginBefore: originalMarginBefore === null ? clip.marginBefore
      : Math.max(0, Math.min(60, originalMarginBefore + (originalStart - start))),
    marginAfter: originalMarginAfter === null ? clip.marginAfter
      : Math.max(0, Math.min(60, originalMarginAfter + (end - originalEnd))),
    status: "confirmado",
    manualCorrection: correctedFields.size > 0,
    correctionProvenance,
    correctedFields: [...correctedFields],
    originalStartSeconds: originalStart, originalEndSeconds: originalEnd,
    originalMarginBefore, originalMarginAfter,
    originalAthlete, originalAthleteTeam, originalType, originalCategories,
    originalAthleteRecorded: true, originalTypeRecorded: true,
    originalCategoriesRecorded: true,
    marginClampedBefore: rawMarginBefore !== null &&
      (rawMarginBefore < 0 || rawMarginBefore > 60),
    marginClampedAfter: rawMarginAfter !== null &&
      (rawMarginAfter < 0 || rawMarginAfter > 60),
    reviewedAt: at, reviewedByRole: "postgame",
    updatedAt: at, updatedByRole: "postgame"
  };
  return { ok: true, clip: HandballPostgameSync.normalizeAutomaticClip(corrected, clip.gameId) };
}

export function correctClipInMap(clips, clipId, patch = {}, options = {}) {
  const current = (clips || {})[clipId];
  const result = correctClip(current, patch, options);
  if (!result.ok) return { ...result, clips: clips || {} };
  return { ok: true, clip: result.clip, clips: { ...(clips || {}), [clipId]: result.clip } };
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};
export function marginCategoryOfClip(clip) {
  if (clip && clip.marginCategory) return clip.marginCategory;
  return HandballPostgameSync.videoMarginCategory({
    resultado: clip && clip.result, tipo: clip && clip.type
  });
}

// Aprende padroes de TODOS os jogos: so cortes confirmados com correccao
// manual contam, e SO o lado realmente corrigido (inicio -> margem antes
// na categoria do primeiro evento; fim -> margem depois na categoria do
// ultimo evento). Lado sem correccao ou sem delta nao gera amostra, e
// reaprender sem mudanca preserva updatedAt (nao actualiza padroes a toa).
export function marginBeforeCategoryOfClip(clip) {
  return (clip && clip.marginBeforeCategory) || marginCategoryOfClip(clip);
}
export function marginAfterCategoryOfClip(clip) {
  return (clip && clip.marginAfterCategory) || marginCategoryOfClip(clip);
}
export function learnMarginPatterns(metadata, options = {}) {
  const meta = HandballPostgameSync.normalizePostgameMetadata(metadata);
  const previous = HandballPostgameSync.normalizeMarginPatterns(
    options.previous || meta.marginPatterns);
  const samples = {};
  const seenSamples = new Set();
  const bucket = key => samples[key] =
    samples[key] || { before: [], after: [], beforeDelta: [], afterDelta: [] };
  Object.entries(meta.games).forEach(([gameId, gameMeta]) => {
    Object.values(gameMeta.clips || {}).forEach(clip => {
      if (clip.status !== "confirmado" || !clip.manualCorrection) return;
      const fields = clip.correctedFields || [];
      const startDelta = clip.originalStartSeconds != null && clip.startSeconds != null
        ? clip.originalStartSeconds - clip.startSeconds : 0;
      const endDelta = clip.originalEndSeconds != null && clip.endSeconds != null
        ? clip.endSeconds - clip.originalEndSeconds : 0;
      const startCorrected = fields.length
        ? fields.includes("inicio") : startDelta !== 0;
      const endCorrected = fields.length
        ? fields.includes("fim") : endDelta !== 0;
      const provenance = clip.correctionProvenance || {};
      // Sugestao automatica aplicada nao e correccao manual: fora dos
      // padroes. Legado sem proveniencia conta como manual.
      const lanceKey = gameId + "|" + (clip.eventId || clip.possessionId ||
        String(clip.sourceKey || clip.id).replace(/^[^:]+:/, ""));
      if (startCorrected && startDelta !== 0 && Math.abs(startDelta) <= 30 &&
          clip.marginBefore != null && !clip.marginClampedBefore &&
          provenance.inicio !== "analise-local" && provenance.inicio !== "nvidia") {
        const key = marginBeforeCategoryOfClip(clip);
        const sampleKey = lanceKey + "|inicio|" + key + "|" + startDelta + "|" + clip.marginBefore;
        if (key && !seenSamples.has(sampleKey)) {
          seenSamples.add(sampleKey);
          bucket(key).before.push(clip.marginBefore);
          bucket(key).beforeDelta.push(startDelta);
        }
      }
      if (endCorrected && endDelta !== 0 && Math.abs(endDelta) <= 30 &&
          clip.marginAfter != null && !clip.marginClampedAfter &&
          provenance.fim !== "analise-local" && provenance.fim !== "nvidia") {
        const key = marginAfterCategoryOfClip(clip);
        const sampleKey = lanceKey + "|fim|" + key + "|" + endDelta + "|" + clip.marginAfter;
        if (key && !seenSamples.has(sampleKey)) {
          seenSamples.add(sampleKey);
          bucket(key).after.push(clip.marginAfter);
          bucket(key).afterDelta.push(endDelta);
        }
      }
    });
  });
  const at = nowIso(options);
  const byCategory = {};
  // Categorias futuras/desconhecidas preservadas, nao apagadas ao reaprender.
  Object.entries(previous.byCategory).forEach(([key, pattern]) => {
    if (!HandballPostgameSync.VIDEO_MARGIN_CATEGORIES.some(c => c.key === key))
      byCategory[key] = pattern;
  });
  Object.entries(samples).forEach(([key, sample]) => {
    const beforeSamples = sample.before.length;
    const afterSamples = sample.after.length;
    if (!beforeSamples && !afterSamples) return;
    const pattern = {
      samples: Math.max(beforeSamples, afterSamples),
      beforeSamples, afterSamples,
      before: beforeSamples ? median(sample.before) : null,
      after: afterSamples ? median(sample.after) : null,
      beforeDelta: beforeSamples ? median(sample.beforeDelta) : null,
      afterDelta: afterSamples ? median(sample.afterDelta) : null,
      updatedAt: at
    };
    const prev = previous.byCategory[key];
    const same = prev && ["samples", "beforeSamples", "afterSamples",
      "before", "after", "beforeDelta", "afterDelta"]
      .every(field => (prev[field] ?? null) === (pattern[field] ?? null));
    if (same) pattern.updatedAt = prev.updatedAt;
    byCategory[key] = pattern;
  });
  const sameAll = JSON.stringify(Object.keys(byCategory).sort()) ===
      JSON.stringify(Object.keys(previous.byCategory).sort()) &&
    Object.entries(byCategory).every(([key, pattern]) =>
      pattern.updatedAt === previous.byCategory[key]?.updatedAt);
  return HandballPostgameSync.normalizeMarginPatterns({
    byCategory, updatedAt: sameAll && previous.updatedAt ? previous.updatedAt : at
  });
}

// Aplica os padroes as margens de um jogo (explicito, idempotente): as
// categorias sem amostras mantem as margens actuais do jogo.
export function applyMarginPatterns(margins, patterns) {
  const current = HandballPostgameSync.normalizeVideoMargins(margins);
  const learned = HandballPostgameSync.normalizeMarginPatterns(patterns);
  const next = { ...current };
  const applied = [], skipped = [];
  Object.entries(learned.byCategory).forEach(([key, pattern]) => {
    if (!next[key]) return;
    // Lado sem amostras mantem a margem actual do jogo.
    const before = pattern.beforeSamples >= 3 ? pattern.before : next[key].before;
    const after = pattern.afterSamples >= 3 ? pattern.after : next[key].after;
    if ((pattern.beforeSamples && pattern.beforeSamples < 3) ||
        (pattern.afterSamples && pattern.afterSamples < 3))
      skipped.push(key);
    if (next[key].before !== before || next[key].after !== after)
      applied.push(key);
    next[key] = { before, after };
  });
  return { margins: HandballPostgameSync.normalizeVideoMargins(next), applied, skipped, minSamples: 3 };
}

export const HandballClipReview = Object.freeze({
  CLIP_REVIEW_STATUSES, CLIP_TYPE_OPTIONS, clipStatusLabel, isReviewedClip,
  reviewSummary, confirmClips, rejectClips, returnClipsToProposed,
  correctClip, correctClipInMap, marginCategoryOfClip,
  marginBeforeCategoryOfClip, marginAfterCategoryOfClip,
  learnMarginPatterns, applyMarginPatterns
});
