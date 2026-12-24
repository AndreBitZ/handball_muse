import { HostedVideoAdapter, AiHelperAdapter, CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.114.0";
// handball_muse dominio pos-jogo: 22a-posjogo-base.mjs (bloco C, extraido de 22-posjogo-sync.mjs sem mudar comportamento).
// Base pura: URL/margens/calibracao/MP4/cortes/exportacao/seleccoes.
// Modulo PURO: contrato de metadados pos-jogo (YouTube nao listado,
// offsets/calibracao/margens, referencia MP4 local, cortes automaticos,
// revisao manual, padroes de margem, registos de exportacao, seleccoes de consulta
// e sugestoes/medicao da analise local MP4), fusao por
// ID com tombstones e
// ambito de escrita por papel.
// Sem DOM, sem rede e sem dados de equipas embutidos.
//
// Regras (decisoes 20-21 dez 2026):
// - iPad Ao vivo escreve jogos/eventos/atletas/treinos/meta/FAP.
// - Mac Pos-jogo devolve SO metadados pos-jogo (fragmento "posjogo"):
//   link YouTube nao listado, offsets por parte e, no futuro, timestamps
//   de cortes por ID. O video nunca vai para a Drive; MP4 local fica no
//   aparelho (referencia local nunca sincroniza).
// - Fusão por ID de corte: o mesmo corte editado nos dois aparelhos fica
//   uma vez (vence o updatedAt mais recente); tombstone apaga e nao
//   ressuscita a partir de copia antiga.
// - Prioridade 3 da auditoria: configuracao de video funde POR CAMPO com
//   versoes (fieldVersions) e tombstones. Apagar link/MP4/ponto de
//   calibracao propaga e nao ressuscita de copia antiga; offset zero
//   versionado vence offset antigo; seleccao criada no iPad nao pisa
//   margens/offsets configurados no Mac (campos diferentes, versoes
//   diferentes). Sem versao (legado) usa-se o updatedAt do jogo.

export const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
export const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
export const iso = v => (typeof v === "string" && v ? v : null);
export const numOrNull = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// Prioridade 6: schema futuro nao e truncado por um aparelho antigo.
// Campos desconhecidos sobrevivem a normalizacao/fusao como dados opacos,
// mas nunca servem de contrabando para credenciais, frames/audio, blob,
// caminho local ou objectos enormes. A versao declarada tambem nao regride.
export const POSTGAME_SCHEMA_VERSION = 1;
const UNKNOWN_DROP_KEY = /^(?:__proto__|constructor|prototype)$|api[-_]?key|client[-_]?secret|access[-_]?token|refresh[-_]?token|token$|password|passwd|secret|credential|authorization|cookie|session[-_]?token|blob|object[-_]?url|local[-_]?path|file[-_]?path|path$|local[-_]?file|frame(?:s|data)?$|audio(?:data|samples?)?$|base64|data[-_]?url/i;
const UNKNOWN_DROP_VALUE = /(?:^|[\s"'(])(?:blob:|file:|data:(?:image|audio|video|application)\/[^\s]*;base64,|\/(?:Users|home|private|var|tmp|Volumes)\/|[A-Za-z]:\\Users\\)/i;
export function sanitizeUnknown(value, depth = 0, budget = { nodes: 0 }) {
  if (++budget.nodes > 5000 || depth > 8) return undefined;
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") {
    if (value.length > 2000 || UNKNOWN_DROP_VALUE.test(value)) return undefined;
    return value;
  }
  if (Array.isArray(value)) {
    const out = [];
    for (const item of value.slice(0, 500)) {
      const clean = sanitizeUnknown(item, depth + 1, budget);
      if (clean !== undefined) out.push(clean);
    }
    return out;
  }
  if (!isObj(value)) return undefined;
  const out = {};
  for (const [key, item] of Object.entries(value).slice(0, 200)) {
    if (!key || key.length > 100 || UNKNOWN_DROP_KEY.test(key)) continue;
    const clean = sanitizeUnknown(item, depth + 1, budget);
    if (clean !== undefined) out[key] = clean;
  }
  return out;
}
export function withUnknown(raw, normalized) {
  if (!isObj(raw) || !isObj(normalized)) return normalized;
  const known = new Set(Object.keys(normalized));
  const unknown = {};
  for (const [key, value] of Object.entries(raw)) {
    if (known.has(key) || !key || key.length > 100 || UNKNOWN_DROP_KEY.test(key)) continue;
    const clean = sanitizeUnknown(value);
    if (clean !== undefined) unknown[key] = clean;
  }
  return { ...unknown, ...normalized };
}
export function mergeUnknown(older, newer, merged) {
  if (!isObj(merged)) return merged;
  const known = new Set(Object.keys(merged));
  const unknown = {};
  [older, newer].forEach(src => {
    if (!isObj(src)) return;
    Object.entries(src).forEach(([key, value]) => {
      if (!known.has(key) && !UNKNOWN_DROP_KEY.test(key)) {
        const clean = sanitizeUnknown(value);
        if (clean !== undefined) unknown[key] = clean;
      }
    });
  });
  return { ...unknown, ...merged };
}
export const cleanToken = (v, fallback = "") => {
  const token = String(v || "").trim();
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(token) ? token : fallback;
};

export function sanitizePostgameVideoUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    // Links de ficheiro local/Drive nunca sao metadado sincronizavel.
    if (CloudFilesAdapter.isVideoHost(u.href)) return "";
    return u.toString();
  } catch (e) { return ""; }
}

// Etapa 3: YouTube e a entrega; a app nao consegue verificar a privacidade
// do video, por isso guarda apenas a confirmacao explicita do utilizador.
// MP4 local e fonte futura de analise/exportacao no Mac: sincroniza-se so a
// referencia (nome/tamanho/duracao), nunca o ficheiro nem um URL local.
export function parseHostedVideoUrl(value) { return HostedVideoAdapter.parse(value); }
export function hostedVideoTimestampUrl(value, seconds) {
  return HostedVideoAdapter.timestampUrl(value, seconds);
}

export const VIDEO_MARGIN_CATEGORIES = Object.freeze([
  { key: "remate", label: "Remate / golo" },
  { key: "contraAtaque", label: "Contra-ataque" },
  { key: "seteMetros", label: "7m" },
  { key: "perda", label: "Perda / roubo / bloco" },
  { key: "defesa", label: "Defesa / falta sofrida" },
  { key: "disciplina", label: "Exclusão / time-out" },
  { key: "outro", label: "Outro evento" }
]);
export const DEFAULT_VIDEO_MARGINS = Object.freeze({
  remate: Object.freeze({ before: 8, after: 5 }),
  contraAtaque: Object.freeze({ before: 12, after: 5 }),
  seteMetros: Object.freeze({ before: 10, after: 8 }),
  perda: Object.freeze({ before: 8, after: 6 }),
  defesa: Object.freeze({ before: 8, after: 6 }),
  disciplina: Object.freeze({ before: 6, after: 8 }),
  outro: Object.freeze({ before: 6, after: 6 })
});
export const clampMargin = v => Math.max(0, Math.min(60, Math.round(Number(v) || 0)));
export function normalizeVideoMargins(raw) {
  const src = isObj(raw) ? raw : {};
  const out = {};
  VIDEO_MARGIN_CATEGORIES.forEach(({ key }) => {
    const item = isObj(src[key]) ? src[key] : {};
    out[key] = withUnknown(item, {
      before: item.before == null ? DEFAULT_VIDEO_MARGINS[key].before : clampMargin(item.before),
      after: item.after == null ? DEFAULT_VIDEO_MARGINS[key].after : clampMargin(item.after)
    });
  });
  return withUnknown(src, out);
}
export function videoMarginCategory(event) {
  const e = event || {};
  const result = String(e.resultado || "");
  const type = String(e.tipo || "");
  if (type.startsWith("CA")) return "contraAtaque";
  if (type === "7m" || result === "7m") return "seteMetros";
  if (["Golo", "Defesa", "Fora / Poste"].includes(result)) return "remate";
  if (["Perda Bola", "Falha Técnica", "Roubo Sofrido", "Roubo Feito",
    "Bloco Sofrido", "Bloco"].includes(result)) return "perda";
  if (["Falta Sofrida"].includes(result)) return "defesa";
  if (["Exclusão 2'", "Time-out", "Desqualificação"].includes(result)) return "disciplina";
  return "outro";
}
export function videoMarginForEvent(metadata, event) {
  const margins = normalizeVideoMargins(metadata && metadata.margins);
  const category = videoMarginCategory(event);
  return { category, ...margins[category] };
}

export function eventPartAndSecond(event) {
  if (!event || event.t == null || !Number.isFinite(Number(event.t))) return null;
  const t = Math.max(0, Number(event.t));
  const part = Number(event.parte) === 2 || (event.parte == null && t >= 1800) ? 2 : 1;
  return { part, eventSecond: part === 2 ? Math.max(0, t - 1800) : t, gameSecond: t };
}

function normalizeCalibrationPoint(raw) {
  if (!isObj(raw) || !raw.id) return null;
  const part = Number(raw.part) === 2 ? 2 : 1;
  const eventSecond = numOrNull(raw.eventSecond);
  const videoSecond = numOrNull(raw.videoSecond);
  if (eventSecond === null || videoSecond === null || eventSecond < 0 || videoSecond < 0) return null;
  return withUnknown(raw, {
    id: String(raw.id).slice(0, 80),
    eventId: raw.eventId ? String(raw.eventId).slice(0, 80) : null,
    part,
    eventSecond: Math.round(eventSecond),
    videoSecond: Math.round(videoSecond),
    impliedOffset: Math.round(videoSecond - eventSecond),
    label: String(raw.label || "").slice(0, 140),
    createdAt: iso(raw.createdAt),
    updatedAt: iso(raw.updatedAt) || iso(raw.createdAt)
  });
}
export function normalizeCalibrationPoints(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : []).forEach(item => {
    const point = normalizeCalibrationPoint(item);
    if (!point) return;
    const prev = byId[point.id];
    if (!prev || String(point.updatedAt || "") >= String(prev.updatedAt || "")) byId[point.id] = point;
  });
  return Object.values(byId).sort((a, b) =>
    a.part - b.part || a.eventSecond - b.eventSecond || a.id.localeCompare(b.id));
}
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};
export function calibrationSummary(rawPoints) {
  const points = normalizeCalibrationPoints(rawPoints);
  const byPart = {};
  [1, 2].forEach(part => {
    const partPoints = points.filter(p => p.part === part);
    const offset = median(partPoints.map(p => p.impliedOffset));
    const errors = offset === null ? [] : partPoints.map(p => Math.abs(p.impliedOffset - offset));
    byPart[part] = {
      part, points: partPoints.length, offset,
      maxErrorSeconds: errors.length ? Math.max(...errors) : null,
      meanErrorSeconds: errors.length
        ? Math.round((errors.reduce((n, v) => n + v, 0) / errors.length) * 10) / 10 : null
    };
  });
  return { points, byPart, totalPoints: points.length };
}

export function normalizeLocalMp4Reference(raw) {
  if (!isObj(raw) || !raw.name) return null;
  const name = String(raw.name).slice(0, 180);
  if (!/\.mp4$/i.test(name)) return null;
  const size = numOrNull(raw.size);
  const duration = numOrNull(raw.durationSeconds);
  return withUnknown(raw, {
    name,
    size: size === null ? null : Math.max(0, Math.round(size)),
    durationSeconds: duration === null ? null : Math.max(0, Math.round(duration)),
    lastModified: numOrNull(raw.lastModified),
    selectedAt: iso(raw.selectedAt),
    deviceRole: cleanToken(raw.deviceRole) || null
  });
}

// --- Prioridade 3: versoes por campo da configuracao de video ---
export const VIDEO_FIELD_KEYS = Object.freeze([
  "video", "offset1", "offset2", "localMp4",
  ...VIDEO_MARGIN_CATEGORIES.map(c => "margin:" + c.key)
]);
const VIDEO_FIELD_KEY_SET = new Set(VIDEO_FIELD_KEYS);
export function normalizeFieldVersions(raw) {
  const out = {};
  Object.entries(isObj(raw) ? raw : {}).forEach(([key, value]) => {
    if (!key || key.length > 100 || UNKNOWN_DROP_KEY.test(key) ||
        !isObj(value) || !iso(value.updatedAt)) return;
    out[key] = withUnknown(value,
      { updatedAt: value.updatedAt, deleted: value.deleted === true });
  });
  return out;
}
export function normalizeDeletedCalibrationPoints(raw) {
  const out = {};
  Object.entries(isObj(raw) ? raw : {}).forEach(([id, when]) => {
    if (id && iso(when)) out[String(id).slice(0, 80)] = when;
  });
  return out;
}
// Confirmacao de privacidade ligada a video+playlist exactos: trocar de
// playlist (ou de video) invalida a confirmacao anterior.
export function privacyConfirmationKey(videoId, playlistId) {
  return videoId ? String(videoId) + "|" + String(playlistId || "") : "";
}
// Offsets: segundos >= 0; se algum esta definido, a 2.a parte comeca
// depois da 1.a. Ambos a zero = ainda por definir (explicito na UI).
export function validateVideoOffsets(offset1, offset2) {
  const o1 = numOrNull(offset1), o2 = numOrNull(offset2);
  if (o1 === null || o2 === null || o1 < 0 || o2 < 0)
    return { ok: false, error: "Offset inválido. Usa segundos ou mm:ss, por exemplo 750 ou 12:30." };
  if ((o1 > 0 || o2 > 0) && o2 <= o1)
    return { ok: false, error: "O início da 2.ª parte tem de ser depois do início da 1.ª parte no vídeo. Corrige os offsets ou calibra com lances conhecidos." };
  return { ok: true, offset1: Math.round(o1), offset2: Math.round(o2) };
}

export const AUTOMATIC_CLIP_CATEGORIES = Object.freeze([
  { key: "posses", label: "Posses" },
  { key: "ataques", label: "Ataques" },
  { key: "defesas", label: "Defesas" },
  { key: "golos", label: "Golos" },
  { key: "foraPoste", label: "Fora / Poste" },
  { key: "faltas", label: "Faltas sofridas" },
  { key: "timeouts", label: "Time-outs" },
  { key: "perdas", label: "Perdas" },
  { key: "roubos", label: "Roubos" },
  { key: "blocos", label: "Blocos" },
  { key: "seteMetros", label: "7m" },
  { key: "exclusoes", label: "Exclusões" },
  { key: "contraAtaques", label: "Contra-ataques" },
  { key: "situacoes", label: "Situações" },
  { key: "jogadas", label: "Jogadas Playbook" }
]);
const CLIP_CATEGORY_KEYS = new Set(AUTOMATIC_CLIP_CATEGORIES.map(c => c.key));
export const cleanText = (v, max=120) => String(v || "").slice(0, max);
export const cleanTeam = v => v === "MinhaEquipa" || v === "Adversário" ? v : "";
export const cleanSecond = v => {
  const n = numOrNull(v);
  return n === null ? null : Math.max(0, Math.round(n));
};
export const cleanDecimal = (v, max=99) => {
  const n = numOrNull(v);
  return n === null ? null : Math.max(0, Math.min(max, Math.round(n * 1000) / 1000));
};
function normalizeClipPerson(raw) {
  if (!isObj(raw)) return null;
  const numeroRaw = numOrNull(raw.numero);
  const numero = numeroRaw === null || numeroRaw < 0 ? null : numeroRaw;
  const nome = cleanText(raw.nome || raw.jogadora, 80)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const cipa = raw.cipa ? cleanText(raw.cipa, 40) : null;
  if (!nome && numero === null && !cipa) return null;
  return withUnknown(raw, { numero: numero === null ? null : Math.round(numero), nome, cipa });
}
function normalizeClipSeven(raw) {
  const seen = new Set(), out = [];
  (Array.isArray(raw) ? raw : []).forEach(item => {
    const person = normalizeClipPerson(item);
    if (!person) return;
    const key = person.cipa || (person.numero + "|" + person.nome);
    if (seen.has(key)) return;
    seen.add(key); out.push(person);
  });
  return out.slice(0, 14);
}
function normalizeClipSourceSnapshot(raw) {
  if (!isObj(raw)) return null;
  const categories = [...new Set((Array.isArray(raw.categories) ? raw.categories : [])
    .map(v => cleanToken(v)).filter(Boolean))];
  const marginCat = v => VIDEO_MARGIN_CATEGORIES.some(c => c.key === v) ? v : "";
  return withUnknown(raw, {
    startSeconds: cleanSecond(raw.startSeconds),
    endSeconds: cleanSecond(raw.endSeconds),
    videoEventSecond: cleanSecond(raw.videoEventSecond),
    eventGameSecond: cleanSecond(raw.eventGameSecond),
    gameStartSeconds: cleanSecond(raw.gameStartSeconds),
    gameEndSeconds: cleanSecond(raw.gameEndSeconds),
    offsetSeconds: cleanSecond(raw.offsetSeconds),
    eventIds: [...new Set((Array.isArray(raw.eventIds) ? raw.eventIds : [])
      .map(id => cleanText(id, 80)).filter(Boolean))].slice(0, 40),
    team: cleanTeam(raw.team), defendingTeam: cleanTeam(raw.defendingTeam),
    athlete: normalizeClipPerson(raw.athlete),
    athleteTeam: cleanTeam(raw.athleteTeam),
    counterpart: normalizeClipPerson(raw.counterpart),
    counterpartTeam: cleanTeam(raw.counterpartTeam),
    result: cleanText(raw.result, 60), outcome: cleanText(raw.outcome, 100),
    type: cleanText(raw.type, 60), zone: cleanText(raw.zone, 60),
    goalZone: cleanText(raw.goalZone, 60),
    situation: cleanText(raw.situation, 60), system: cleanText(raw.system, 60),
    playId: cleanText(raw.playId, 80), playVariantId: cleanText(raw.playVariantId, 80),
    playLabel: cleanText(raw.playLabel, 120), playPhase: cleanText(raw.playPhase, 20),
    playSystem: cleanText(raw.playSystem, 40), playTeam: cleanText(raw.playTeam, 80),
    categories,
    marginBefore: cleanSecond(raw.marginBefore),
    marginAfter: cleanSecond(raw.marginAfter),
    marginBeforeCategory: marginCat(raw.marginBeforeCategory),
    marginAfterCategory: marginCat(raw.marginAfterCategory)
  });
}
function normalizeClipCalibration(raw) {
  if (!isObj(raw)) return null;
  const points = cleanSecond(raw.points);
  if (points === null) return null;
  return withUnknown(raw, {
    part: Number(raw.part) === 2 ? 2 : 1,
    points,
    maxErrorSeconds: cleanSecond(raw.maxErrorSeconds),
    meanErrorSeconds: numOrNull(raw.meanErrorSeconds) === null ? null
      : Math.max(0, Math.round(Number(raw.meanErrorSeconds) * 10) / 10),
    offsetSeconds: cleanSecond(raw.offsetSeconds),
    calibrationOffsetSeconds: raw.calibrationOffsetSeconds == null ? null
      : Math.round(Number(raw.calibrationOffsetSeconds)),
    offsetDeltaSeconds: raw.offsetDeltaSeconds == null ? null
      : Math.max(0, Math.round(Number(raw.offsetDeltaSeconds))),
    offsetApplied: raw.offsetApplied === true
  });
}
export function normalizeClip(raw, gameId) {
  if (!isObj(raw) || !raw.id) return null;
  const start = cleanSecond(raw.startSeconds), end = cleanSecond(raw.endSeconds);
  const categories = [...new Set((Array.isArray(raw.categories) ? raw.categories : [])
    .map(v => cleanToken(v)).filter(Boolean))];
  const eventIds = [...new Set((Array.isArray(raw.eventIds) ? raw.eventIds : [])
    .map(id => cleanText(id, 80)).filter(Boolean))].slice(0, 40);
  const athlete = normalizeClipPerson(raw.athlete || {
    numero: raw.athleteNumber, nome: raw.athleteName, cipa: raw.athleteCipa
  });
  const counterpart = normalizeClipPerson(raw.counterpart);
  const unsupportedReasons = [];
  if (!["proposto", "confirmado", "rejeitado"].includes(cleanToken(raw.status, "proposto")))
    unsupportedReasons.push("estado desconhecido: " + cleanToken(raw.status));
  if (!["posse", "evento", "sequencia"].includes(cleanToken(raw.kind, "evento")))
    unsupportedReasons.push("tipo de corte desconhecido: " + cleanToken(raw.kind));
  if (raw.confidence && !["baixa", "media", "alta"].includes(cleanToken(raw.confidence)))
    unsupportedReasons.push("confiança desconhecida: " + cleanToken(raw.confidence));
  categories.filter(k => !CLIP_CATEGORY_KEYS.has(k))
    .forEach(k => unsupportedReasons.push("categoria desconhecida: " + k));
  if (start === null || end === null || end <= start)
    unsupportedReasons.push("janela inválida ou vazia");
  if (Array.isArray(raw.eventIds) && raw.eventIds.length > 40)
    unsupportedReasons.push("eventIds truncados a 40");
  if (Array.isArray(raw.seven) && raw.seven.length > 14)
    unsupportedReasons.push("sete de ataque truncado a 14");
  if (Array.isArray(raw.sevenDefesa) && raw.sevenDefesa.length > 14)
    unsupportedReasons.push("sete de defesa truncado a 14");
  return withUnknown(raw, {
    id: cleanText(raw.id, 100),
    gameId: cleanText(raw.gameId || gameId || "", 80),
    eventId: raw.eventId ? cleanText(raw.eventId, 80) : (eventIds[0] || null),
    eventIds,
    possessionId: raw.possessionId ? cleanText(raw.possessionId, 100) : null,
    // Prioridade 5: identidade estavel do lance (independente do indice do
    // evento) e snapshot automatico para detectar revisto obsoleto/orfao.
    sourceKey: cleanText(raw.sourceKey, 140),
    sourceEventKeys: [...new Set((Array.isArray(raw.sourceEventKeys)
      ? raw.sourceEventKeys : []).map(id => cleanText(id, 140)).filter(Boolean))].slice(0, 40),
    sourceSnapshot: normalizeClipSourceSnapshot(raw.sourceSnapshot),
    kind: cleanToken(raw.kind, "evento"),
    categories,
    part: Number.isInteger(Number(raw.part)) && Number(raw.part) >= 1 && Number(raw.part) <= 9 ? Number(raw.part) : null,
    gameStartSeconds: cleanSecond(raw.gameStartSeconds),
    gameEndSeconds: cleanSecond(raw.gameEndSeconds),
    eventGameSecond: cleanSecond(raw.eventGameSecond),
    videoEventSecond: cleanSecond(raw.videoEventSecond),
    startSeconds: start,
    endSeconds: end === null ? null : Math.max(start || 0, end),
    marginBefore: cleanSecond(raw.marginBefore),
    marginAfter: cleanSecond(raw.marginAfter),
    label: cleanText(raw.label, 180),
    team: cleanTeam(raw.team),
    teamName: cleanText(raw.teamName, 80),
    defendingTeam: cleanTeam(raw.defendingTeam),
    defendingTeamName: cleanText(raw.defendingTeamName, 80),
    athlete,
    athleteTeam: cleanTeam(raw.athleteTeam),
    counterpart,
    counterpartTeam: cleanTeam(raw.counterpartTeam),
    result: cleanText(raw.result, 60),
    outcome: cleanText(raw.outcome, 100),
    type: cleanText(raw.type, 60),
    zone: cleanText(raw.zone, 60),
    goalZone: cleanText(raw.goalZone, 60),
    situation: cleanText(raw.situation, 60),
    system: cleanText(raw.system, 60),
    playId: cleanText(raw.playId, 80) || null,
    playVariantId: cleanText(raw.playVariantId, 80) || null,
    playLabel: cleanText(raw.playLabel, 120),
    playPhase: cleanText(raw.playPhase, 20),
    playSystem: cleanText(raw.playSystem, 40),
    playTeam: cleanText(raw.playTeam, 80),
    xg: cleanDecimal(raw.xg),
    xgShots: cleanSecond(raw.xgShots),
    shotEventIds: [...new Set((Array.isArray(raw.shotEventIds)
      ? raw.shotEventIds : []).map(id => cleanText(id, 80)).filter(Boolean))]
      .slice(0, 40),
    seven: normalizeClipSeven(raw.seven),
    sevenDefesa: normalizeClipSeven(raw.sevenDefesa),
    sevenCoverage: cleanToken(raw.sevenCoverage, "sem-cobertura"),
    sevenExpected: (() => {
      const src = isObj(raw.sevenExpected) ? raw.sevenExpected : {};
      const n = v => v == null || !Number.isFinite(Number(v)) ? null
        : Math.max(0, Math.min(14, Math.round(Number(v))));
      return { ataque: n(src.ataque), defesa: n(src.defesa) };
    })(),
    sevenIssues: [...new Set((Array.isArray(raw.sevenIssues) ? raw.sevenIssues : [])
      .map(v => cleanText(v, 140)).filter(Boolean))].slice(0, 8),
    confidence: cleanToken(raw.confidence, null),
    confidenceReasons: [...new Set((Array.isArray(raw.confidenceReasons)
      ? raw.confidenceReasons : []).map(v => cleanText(v, 140)).filter(Boolean))].slice(0, 8),
    calibration: normalizeClipCalibration(raw.calibration),
    marginCategory: cleanToken(raw.marginCategory),
    marginBeforeCategory: cleanToken(raw.marginBeforeCategory),
    marginAfterCategory: cleanToken(raw.marginAfterCategory),
    source: raw.source === "automatico-eventos" ? raw.source : cleanText(raw.source, 60),
    status: cleanToken(raw.status, "proposto"),
    // Etapa 5: revisao manual depois do automatico. O snapshot automatico
    // fica guardado para aprender padroes e para regenerar nao pisar.
    manualCorrection: raw.manualCorrection === true,
    // Proveniencia por lado da janela: correccao manual do Andre vs
    // sugestao automatica aplicada (analise local/Nvidia). Sugestao
    // aplicada NUNCA alimenta padroes de margem nem medicao (prioridade 7).
    correctionProvenance: (() => {
      const src = isObj(raw.correctionProvenance) ? raw.correctionProvenance : {};
      const clean = v => ["manual", "analise-local", "nvidia"].includes(v) ? v : null;
      const out = {};
      if (clean(src.inicio)) out.inicio = clean(src.inicio);
      if (clean(src.fim)) out.fim = clean(src.fim);
      return out;
    })(),
    correctedFields: [...new Set((Array.isArray(raw.correctedFields) ? raw.correctedFields : [])
      .map(v => cleanToken(v)).filter(Boolean))],
    originalStartSeconds: cleanSecond(raw.originalStartSeconds),
    originalEndSeconds: cleanSecond(raw.originalEndSeconds),
    originalMarginBefore: cleanSecond(raw.originalMarginBefore),
    originalMarginAfter: cleanSecond(raw.originalMarginAfter),
    originalAthlete: normalizeClipPerson(raw.originalAthlete),
    originalAthleteTeam: cleanTeam(raw.originalAthleteTeam),
    originalType: cleanText(raw.originalType, 60),
    originalCategories: [...new Set((Array.isArray(raw.originalCategories) ? raw.originalCategories : [])
      .map(v => cleanToken(v)).filter(Boolean))],
    originalAthleteRecorded: raw.originalAthleteRecorded === true,
    originalTypeRecorded: raw.originalTypeRecorded === true,
    originalCategoriesRecorded: raw.originalCategoriesRecorded === true,
    marginClampedBefore: raw.marginClampedBefore === true,
    marginClampedAfter: raw.marginClampedAfter === true,
    supported: unsupportedReasons.length === 0,
    unsupportedReasons,
    reviewedAt: iso(raw.reviewedAt),
    reviewedByRole: cleanToken(raw.reviewedByRole) || null,
    generatedAt: iso(raw.generatedAt),
    updatedAt: iso(raw.updatedAt),
    updatedByRole: raw.updatedByRole === "postgame" ? "postgame"
      : raw.updatedByRole === "live" ? "live" : null
  });
}
export function normalizeAutomaticClip(raw, gameId) {
  return normalizeClip(raw, gameId);
}

// Etapa 6: registo de exportacao de cortes feita no Mac. So nomes de
// ficheiro e metadados; blob, caminho local e video nunca sincronizam.
// O iPad recebe o registo com os timestamps dos cortes.
const cleanFileName = v => {
  const name = cleanText(v, 180);
  // Nome de ficheiro, nunca caminho nem URL local.
  return name && !/[/\\:]/.test(name) && !/^blob:/i.test(name) ? name : "";
};
export function normalizeExportRecord(raw) {
  if (!isObj(raw) || !raw.id) return null;
  const files = [...new Set((Array.isArray(raw.files) ? raw.files : [])
    .map(cleanFileName).filter(Boolean))].slice(0, 500);
  return withUnknown(raw, {
    id: cleanText(raw.id, 80),
    mode: cleanToken(raw.mode, "individual"),
    scope: cleanToken(raw.scope, "confirmados"),
    category: cleanToken(raw.category),
    status: cleanToken(raw.status, "concluido"),
    clipIds: [...new Set((Array.isArray(raw.clipIds) ? raw.clipIds : [])
      .map(id => cleanText(id, 100)).filter(Boolean))].slice(0, 500),
    files,
    trainingFile: cleanFileName(raw.trainingFile),
    timestampsFile: cleanFileName(raw.timestampsFile),
    totalClips: cleanSecond(raw.totalClips),
    exportedClips: cleanSecond(raw.exportedClips),
    exportedFiles: cleanSecond(raw.exportedFiles),
    failedClips: (Array.isArray(raw.failedClips) ? raw.failedClips : [])
      .filter(isObj).slice(0, 100).map(f => withUnknown(f, {
        clipId: cleanText(f.clipId, 100), error: cleanText(f.error, 160)
      })),
    totalDurationSeconds: cleanSecond(raw.totalDurationSeconds),
    route: cleanToken(raw.route, ""),
    verifiedClips: cleanSecond(raw.verifiedClips),
    verificationWarnings: [...new Set((Array.isArray(raw.verificationWarnings)
      ? raw.verificationWarnings : [])
      .map(w => cleanText(w, 200)).filter(Boolean))].slice(0, 10),
    stoppedReason: cleanText(raw.stoppedReason, 240),
    exportedAt: iso(raw.exportedAt),
    updatedAt: iso(raw.updatedAt) || iso(raw.exportedAt),
    deviceRole: cleanToken(raw.deviceRole) || null
  });
}
export function normalizeExportRecords(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : []).forEach(item => {
    const record = normalizeExportRecord(item);
    if (!record) return;
    const prev = byId[record.id];
    if (!prev || String(record.updatedAt || "") >= String(prev.updatedAt || ""))
      byId[record.id] = record;
  });
  // Historico curto: ultimas 20 exportacoes por jogo.
  return Object.values(byId)
    .sort((a, b) => String(a.exportedAt || "").localeCompare(String(b.exportedAt || "")) ||
      a.id.localeCompare(b.id))
    .slice(-100);
}

// Etapa 7: seleccoes de consulta ("Minha seleccao" e listas guardadas).
// Vivem nos metadados posjogo para o iPad criar/consultar e o Mac receber
// por sincronizacao, sem MP4 no iPad e sem tocar jogos/eventos. Guardam
// IDs e ordem dos cortes + filtros usados; nunca video, caminho ou blob.
export const MY_CLIP_SELECTION_ID = "minha-seleccao";
const SELECTION_FILTER_KEYS = ["category", "athlete", "zone", "situation",
  "system", "seven", "team", "status", "search"];
function normalizeSelectionFilters(raw) {
  const src = isObj(raw) ? raw : {}, out = {};
  SELECTION_FILTER_KEYS.forEach(key => {
    const value = cleanText(src[key], key === "seven" ? 500 : 160).trim();
    if (value) out[key] = value;
  });
  if (src.onlySelection === true) out.onlySelection = true;
  return withUnknown(src, out);
}
function normalizeSelectionMembers(raw, clipIds, updatedAt) {
  const members = {};
  const src = isObj(raw) ? raw : {};
  Object.entries(src).slice(0, 1000).forEach(([clipId, value]) => {
    const id = cleanText(clipId, 100);
    if (!id || !isObj(value)) return;
    members[id] = withUnknown(value, {
      addedAt: iso(value.addedAt), removedAt: iso(value.removedAt),
      updatedAt: iso(value.updatedAt) || iso(value.removedAt) || iso(value.addedAt),
      order: numOrNull(value.order) === null ? null : Math.round(Number(value.order))
    });
  });
  clipIds.forEach((id, index) => {
    if (!members[id]) members[id] = {
      addedAt: updatedAt, removedAt: null, updatedAt, order: index
    };
    else if (members[id].order === null) members[id].order = index;
  });
  return members;
}
function selectionClipIdsFromMembers(members, fallbackIds) {
  const present = Object.entries(members || {})
    .filter(([, m]) => m && !m.removedAt)
    .sort((a, b) =>
      (a[1].order ?? Number.MAX_SAFE_INTEGER) - (b[1].order ?? Number.MAX_SAFE_INTEGER) ||
      String(a[1].addedAt || "").localeCompare(String(b[1].addedAt || "")) ||
      a[0].localeCompare(b[0]))
    .map(([id]) => id);
  return present.length || Object.keys(members || {}).length
    ? present.slice(0, 500) : [...fallbackIds].slice(0, 500);
}
export function normalizeClipSelection(raw) {
  if (!isObj(raw) || !raw.id) return null;
  const id = cleanText(raw.id, 100);
  const declaredIds = [...new Set((Array.isArray(raw.clipIds) ? raw.clipIds : [])
    .map(v => cleanText(v, 100)).filter(Boolean))].slice(0, 500);
  const updatedAt = iso(raw.updatedAt) || iso(raw.createdAt);
  const members = normalizeSelectionMembers(raw.members, declaredIds, updatedAt);
  const clipIds = selectionClipIdsFromMembers(members, declaredIds);
  return withUnknown(raw, {
    id,
    name: cleanText(raw.name || (id === MY_CLIP_SELECTION_ID ? "Minha selecção" : "Selecção"), 80),
    clipIds,
    members,
    truncated: declaredIds.length >= 500 || Object.keys(members).length > 500,
    filters: normalizeSelectionFilters(raw.filters),
    createdAt: iso(raw.createdAt),
    updatedAt,
    updatedByRole: raw.updatedByRole === "postgame" ? "postgame"
      : raw.updatedByRole === "live" ? "live" : null
  });
}
export function mergeClipSelections(aRaw, bRaw) {
  const a = normalizeClipSelection(aRaw), b = normalizeClipSelection(bRaw);
  if (!a) return b;
  if (!b) return a;
  const newer = String(b.updatedAt || "") >= String(a.updatedAt || "") ? b : a;
  const members = {};
  [a, b].forEach(selection => {
    Object.entries(selection.members || {}).forEach(([clipId, member]) => {
      const prev = members[clipId];
      if (!prev || String(member.updatedAt || "") >= String(prev.updatedAt || ""))
        members[clipId] = clone(member);
    });
  });
  return normalizeClipSelection({
    ...clone(newer), members,
    clipIds: selectionClipIdsFromMembers(members, []),
    createdAt: [a.createdAt, b.createdAt].filter(Boolean).sort()[0] || null,
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null
  });
}
export function normalizeClipSelections(raw) {
  const byId = {};
  (Array.isArray(raw) ? raw : Object.values(isObj(raw) ? raw : {})).forEach(item => {
    const selection = normalizeClipSelection(item);
    if (!selection) return;
    byId[selection.id] = byId[selection.id]
      ? mergeClipSelections(byId[selection.id], selection) : selection;
  });
  return Object.values(byId).sort((a, b) =>
    (a.id === MY_CLIP_SELECTION_ID ? -1 : b.id === MY_CLIP_SELECTION_ID ? 1 :
      String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
      a.name.localeCompare(b.name) || a.id.localeCompare(b.id))).slice(0, 100);
}


// Etapa 8: analise local do MP4 no Mac. Sincronizam-se apenas definicoes,
// registos de execucao, sugestoes de janela e medicao contra confirmados.
// Frames, amostras de audio, caminho local, blob e video nunca entram aqui.
