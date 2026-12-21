// handball_muse modulo 25-revisao-cortes.mjs - etapa 5 pos-jogo.
// Revisao manual SO depois dos cortes automaticos (etapa 4): confirmar em
// lote, corrigir inicio/fim/atleta/tipo/categorias, rejeitar, voltar a
// proposto e aprender padroes de margem das correccoes confirmadas.
// Modulo puro: sem DOM, sem rede, sem dados de equipas. Quem chama (Mac)
// grava no fragmento posjogo; o iPad apenas consulta os estados.
import { semAcentos } from "./01-utils-xg.mjs?v=v8.62.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.62.0";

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
  const originalAthlete = clip.originalAthlete !== undefined && clip.originalAthlete !== null
    ? cleanPerson(clip.originalAthlete)
    : (clip.manualCorrection ? cleanPerson(clip.originalAthlete) : cleanPerson(clip.athlete));
  const originalAthleteTeam = cleanTeam(clip.originalAthleteTeam ||
    (clip.manualCorrection ? "" : clip.athleteTeam));
  if (!samePerson(athlete, originalAthlete) ||
      athleteTeam !== originalAthleteTeam) correctedFields.add("atleta");
  else correctedFields.delete("atleta");
  const originalType = clip.originalType || (clip.manualCorrection ? "" : String(clip.type || ""));
  if (type !== originalType) correctedFields.add("tipo"); else correctedFields.delete("tipo");
  const originalCategories = (clip.originalCategories && clip.originalCategories.length)
    ? [...clip.originalCategories] : [...(clip.categories || [])];
  if (categories.slice().sort().join(",") !== originalCategories.slice().sort().join(","))
    correctedFields.add("categorias");
  else correctedFields.delete("categorias");

  const at = nowIso(options);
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
    correctedFields: [...correctedFields],
    originalStartSeconds: originalStart, originalEndSeconds: originalEnd,
    originalMarginBefore, originalMarginAfter,
    originalAthlete, originalAthleteTeam, originalType, originalCategories,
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
// manual de inicio/fim contam. Sugestao = mediana absoluta das margens
// efectivas; delta = mediana do ajuste face a janela automatica.
export function learnMarginPatterns(metadata, options = {}) {
  const meta = HandballPostgameSync.normalizePostgameMetadata(metadata);
  const samples = {};
  Object.values(meta.games).forEach(gameMeta => {
    Object.values(gameMeta.clips || {}).forEach(clip => {
      if (clip.status !== "confirmado" || !clip.manualCorrection) return;
      if (!(clip.correctedFields || []).some(f => f === "inicio" || f === "fim")) return;
      const key = marginCategoryOfClip(clip);
      if (!key) return;
      samples[key] = samples[key] || { before: [], after: [], beforeDelta: [], afterDelta: [] };
      if (clip.marginBefore != null) samples[key].before.push(clip.marginBefore);
      if (clip.marginAfter != null) samples[key].after.push(clip.marginAfter);
      if (clip.originalStartSeconds != null && clip.startSeconds != null)
        samples[key].beforeDelta.push(clip.originalStartSeconds - clip.startSeconds);
      if (clip.originalEndSeconds != null && clip.endSeconds != null)
        samples[key].afterDelta.push(clip.endSeconds - clip.originalEndSeconds);
    });
  });
  const at = nowIso(options);
  const byCategory = {};
  Object.entries(samples).forEach(([key, s]) => {
    const count = Math.max(s.before.length, s.after.length);
    if (!count) return;
    byCategory[key] = {
      samples: count,
      before: median(s.before) ?? 0,
      after: median(s.after) ?? 0,
      beforeDelta: median(s.beforeDelta) ?? 0,
      afterDelta: median(s.afterDelta) ?? 0,
      updatedAt: at
    };
  });
  return HandballPostgameSync.normalizeMarginPatterns({ byCategory, updatedAt: at });
}

// Aplica os padroes as margens de um jogo (explicito, idempotente): as
// categorias sem amostras mantem as margens actuais do jogo.
export function applyMarginPatterns(margins, patterns) {
  const current = HandballPostgameSync.normalizeVideoMargins(margins);
  const learned = HandballPostgameSync.normalizeMarginPatterns(patterns);
  const next = { ...current };
  const applied = [];
  Object.entries(learned.byCategory).forEach(([key, pattern]) => {
    if (!next[key]) return;
    if (next[key].before !== pattern.before || next[key].after !== pattern.after)
      applied.push(key);
    next[key] = { before: pattern.before, after: pattern.after };
  });
  return { margins: HandballPostgameSync.normalizeVideoMargins(next), applied };
}

export const HandballClipReview = Object.freeze({
  CLIP_REVIEW_STATUSES, CLIP_TYPE_OPTIONS, clipStatusLabel, isReviewedClip,
  reviewSummary, confirmClips, rejectClips, returnClipsToProposed,
  correctClip, correctClipInMap, marginCategoryOfClip,
  learnMarginPatterns, applyMarginPatterns
});
