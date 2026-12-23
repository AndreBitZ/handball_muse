// handball_muse modulo 22-posjogo-sync.mjs - etapas 2-10 pos-jogo.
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

const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const iso = v => (typeof v === "string" && v ? v : null);
const numOrNull = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// Prioridade 6: schema futuro nao e truncado por um aparelho antigo.
// Campos desconhecidos sobrevivem a normalizacao/fusao como dados opacos,
// mas nunca servem de contrabando para credenciais, frames/audio, blob,
// caminho local ou objectos enormes. A versao declarada tambem nao regride.
export const POSTGAME_SCHEMA_VERSION = 1;
const UNKNOWN_DROP_KEY = /^(?:__proto__|constructor|prototype)$|api[-_]?key|client[-_]?secret|access[-_]?token|refresh[-_]?token|token$|password|passwd|secret|credential|authorization|cookie|session[-_]?token|blob|object[-_]?url|local[-_]?path|file[-_]?path|path$|local[-_]?file|frame(?:s|data)?$|audio(?:data|samples?)?$|base64|data[-_]?url/i;
const UNKNOWN_DROP_VALUE = /(?:^|[\s"'(])(?:blob:|file:|data:(?:image|audio|video|application)\/[^\s]*;base64,|\/(?:Users|home|private|var|tmp|Volumes)\/|[A-Za-z]:\\Users\\)/i;
function sanitizeUnknown(value, depth = 0, budget = { nodes: 0 }) {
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
function withUnknown(raw, normalized) {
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
function mergeUnknown(older, newer, merged) {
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
const cleanToken = (v, fallback = "") => {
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
    if (/drive\.google\.com|docs\.google\.com/i.test(u.hostname)) return "";
    return u.toString();
  } catch (e) { return ""; }
}

// Etapa 3: YouTube e a entrega; a app nao consegue verificar a privacidade
// do video, por isso guarda apenas a confirmacao explicita do utilizador.
// MP4 local e fonte futura de analise/exportacao no Mac: sincroniza-se so a
// referencia (nome/tamanho/duracao), nunca o ficheiro nem um URL local.
export function parseYouTubeUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  let u;
  try { u = new URL(raw); } catch (e) { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  let videoId = "";
  if (host === "youtu.be") videoId = u.pathname.split("/").filter(Boolean)[0] || "";
  else if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    if (u.pathname === "/watch") videoId = u.searchParams.get("v") || "";
    else {
      const parts = u.pathname.split("/").filter(Boolean);
      if (["shorts", "live", "embed", "v"].includes(parts[0])) videoId = parts[1] || "";
    }
  } else return null;
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) return null;
  const playlistRaw = u.searchParams.get("list") || "";
  const playlistId = /^[A-Za-z0-9_-]{6,80}$/.test(playlistRaw) ? playlistRaw : "";
  const canonical = new URL("https://www.youtube.com/watch");
  canonical.searchParams.set("v", videoId);
  if (playlistId) canonical.searchParams.set("list", playlistId);
  return { provider: "youtube", videoId, playlistId, url: canonical.toString() };
}
export function youtubeTimestampUrl(value, seconds) {
  const parsed = parseYouTubeUrl(value);
  if (!parsed) return "";
  const u = new URL(parsed.url);
  u.searchParams.set("t", String(Math.max(0, Math.round(Number(seconds) || 0))));
  return u.toString();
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
const clampMargin = v => Math.max(0, Math.min(60, Math.round(Number(v) || 0)));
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
export function eventVideoWindow(metadata, event) {
  const at = eventPartAndSecond(event);
  if (!at) return null;
  const meta = normalizeGameMeta(metadata);
  const margin = videoMarginForEvent(meta, event);
  const eventSecond = Math.max(0, Math.round(meta.videoOffsets[at.part] + at.eventSecond));
  return {
    part: at.part, category: margin.category,
    before: margin.before, after: margin.after,
    eventSecond,
    startSeconds: Math.max(0, eventSecond - margin.before),
    endSeconds: eventSecond + margin.after
  };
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
  { key: "situacoes", label: "Situações" }
]);
const CLIP_CATEGORY_KEYS = new Set(AUTOMATIC_CLIP_CATEGORIES.map(c => c.key));
const cleanText = (v, max=120) => String(v || "").slice(0, max);
const cleanTeam = v => v === "MinhaEquipa" || v === "Adversário" ? v : "";
const cleanSecond = v => {
  const n = numOrNull(v);
  return n === null ? null : Math.max(0, Math.round(n));
};
const cleanDecimal = (v, max=99) => {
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
function normalizeClip(raw, gameId) {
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
function mergeLocalAnalysis(local, remote) {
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
      ? model : "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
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
function mergeNvidiaPoc(local, remote) {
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
function mergeTrackingPoc(local, remote) {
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

function normalizeGameMeta(raw) {
  const g = isObj(raw) ? raw : {};
  const clips = {};
  Object.values(isObj(g.clips) ? g.clips : {}).forEach(c => {
    const n = normalizeClip(c, g.gameId);
    if (n) clips[n.id] = n;
  });
  const deletedClips = {};
  Object.entries(isObj(g.deletedClips) ? g.deletedClips : {}).forEach(([id, when]) => {
    if (id && iso(when)) deletedClips[String(id).slice(0, 80)] = when;
  });
  // Tombstone manda sobre copia antiga do mesmo corte.
  Object.entries(deletedClips).forEach(([id, when]) => {
    if (clips[id] && String(clips[id].updatedAt || "") <= when) delete clips[id];
  });
  // Legado prioridade 7: cortes confirmados aplicando sugestao antes de
  // existir proveniencia ganham-na a partir da sugestao aplicada cuja
  // janela coincide, lado a lado (so o lado que a sugestao mudou).
  [["analise-local", normalizeLocalAnalysis(g.localAnalysis).suggestions],
   ["nvidia", normalizeNvidiaPoc(g.nvidiaPoc).suggestions]].forEach(([source, suggestions]) => {
    Object.values(suggestions || {}).forEach(suggestion => {
      const clip = suggestion && clips[suggestion.clipId];
      if (!clip || suggestion.status !== "aplicada") return;
      const provenance = { ...(clip.correctionProvenance || {}) };
      if (!provenance.inicio && suggestion.deltaStartSeconds &&
          clip.startSeconds === suggestion.suggestedStartSeconds)
        provenance.inicio = source;
      if (!provenance.fim && suggestion.deltaEndSeconds &&
          clip.endSeconds === suggestion.suggestedEndSeconds)
        provenance.fim = source;
      clip.correctionProvenance = provenance;
    });
  });
  const off = isObj(g.videoOffsets) ? g.videoOffsets : {};
  const parsedVideo = parseYouTubeUrl(g.videoUrl);
  const privacyKey = parsedVideo
    ? privacyConfirmationKey(parsedVideo.videoId, parsedVideo.playlistId) : "";
  const privacyFor = cleanText(g.privacyConfirmedFor, 120);
  // Confirmacao feita para outro video/playlist nao sobrevive a troca.
  const privacyOk = !!parsedVideo && (!privacyFor || privacyFor === privacyKey);
  const deletedCalibrationPoints = normalizeDeletedCalibrationPoints(
    g.deletedCalibrationPoints);
  return withUnknown(g, {
    videoUrl: parsedVideo ? parsedVideo.url : sanitizePostgameVideoUrl(g.videoUrl),
    videoProvider: parsedVideo ? "youtube" : "",
    videoId: parsedVideo ? parsedVideo.videoId : "",
    playlistId: parsedVideo ? parsedVideo.playlistId : "",
    privacyConfirmedAt: privacyOk ? iso(g.privacyConfirmedAt) : null,
    privacyConfirmedFor: privacyOk && iso(g.privacyConfirmedAt) ? privacyKey : "",
    videoOffsets: {
      1: Math.max(0, Math.round(numOrNull(off[1]) || 0)),
      2: Math.max(0, Math.round(numOrNull(off[2]) || 0))
    },
    videoOffsetDefined: (() => {
      const declared = isObj(g.videoOffsetDefined) ? g.videoOffsetDefined : {};
      const versions = isObj(g.fieldVersions) ? g.fieldVersions : {};
      return {
        1: declared[1] === true || !!versions.offset1 ||
          Math.max(0, Math.round(numOrNull(off[1]) || 0)) > 0,
        2: declared[2] === true || !!versions.offset2 ||
          Math.max(0, Math.round(numOrNull(off[2]) || 0)) > 0
      };
    })(),
    calibrationPoints: normalizeCalibrationPoints(g.calibrationPoints)
      .filter(point => !deletedCalibrationPoints[point.id] ||
        String(point.updatedAt || "") > deletedCalibrationPoints[point.id]),
    deletedCalibrationPoints,
    margins: normalizeVideoMargins(g.margins),
    fieldVersions: normalizeFieldVersions(g.fieldVersions),
    localMp4: normalizeLocalMp4Reference(g.localMp4),
    clips, deletedClips,
    exports: normalizeExportRecords(g.exports),
    localAnalysis: normalizeLocalAnalysis(g.localAnalysis),
    nvidiaPoc: normalizeNvidiaPoc(g.nvidiaPoc),
    trackingPoc: normalizeTrackingPoc(g.trackingPoc),
    selections: (() => {
      const deletedSelections = {};
      Object.entries(isObj(g.deletedSelections) ? g.deletedSelections : {})
        .forEach(([id, when]) => {
          if (id && iso(when)) deletedSelections[String(id).slice(0, 100)] = when;
        });
      return normalizeClipSelections(g.selections).filter(selection =>
        !deletedSelections[selection.id] ||
        String(selection.updatedAt || "") > deletedSelections[selection.id]);
    })(),
    deletedSelections: (() => {
      const out = {};
      Object.entries(isObj(g.deletedSelections) ? g.deletedSelections : {})
        .forEach(([id, when]) => {
          if (id && iso(when)) out[String(id).slice(0, 100)] = when;
        });
      return out;
    })(),
    updatedAt: iso(g.updatedAt)
  });
}

// Etapa 5: padroes de margem aprendidos das correccoes manuais confirmadas.
// Guardam a mediana absoluta sugerida por categoria de margem; aplicar e
// explicito no Mac e idempotente (nao soma outra vez a cada aplicacao).
export function normalizeMarginPatterns(raw) {
  const src = isObj(raw) ? raw : {};
  const byCategory = {};
  Object.entries(isObj(src.byCategory) ? src.byCategory : {}).forEach(([key, value]) => {
    if (!VIDEO_MARGIN_CATEGORIES.some(c => c.key === key) && cleanToken(key)) {
      const clean = sanitizeUnknown(value);
      if (clean !== undefined) byCategory[key] = clean;
    }
  });
  VIDEO_MARGIN_CATEGORIES.forEach(({ key }) => {
    const item = isObj(src.byCategory && src.byCategory[key]) ? src.byCategory[key] : null;
    if (!item) return;
    const samples = cleanSecond(item.samples);
    // Prioridade 5: amostras por lado. Legado sem lados conta para os dois;
    // lado sem amostras fica null e nunca sobrescreve a margem do jogo.
    const beforeSamples = item.beforeSamples == null ? (samples || 0)
      : (cleanSecond(item.beforeSamples) || 0);
    const afterSamples = item.afterSamples == null ? (samples || 0)
      : (cleanSecond(item.afterSamples) || 0);
    if (!beforeSamples && !afterSamples) return;
    byCategory[key] = withUnknown(item, {
      samples: Math.max(beforeSamples, afterSamples),
      beforeSamples, afterSamples,
      before: beforeSamples ? clampMargin(item.before) : null,
      after: afterSamples ? clampMargin(item.after) : null,
      beforeDelta: beforeSamples
        ? Math.max(-60, Math.min(60, Math.round(Number(item.beforeDelta) || 0))) : null,
      afterDelta: afterSamples
        ? Math.max(-60, Math.min(60, Math.round(Number(item.afterDelta) || 0))) : null,
      updatedAt: iso(item.updatedAt)
    });
  });
  return withUnknown(src, { byCategory, updatedAt: iso(src.updatedAt) });
}
function mergeMarginPatterns(local, remote) {
  const a = normalizeMarginPatterns(local), b = normalizeMarginPatterns(remote);
  const byCategory = {};
  [a, b].forEach(src => Object.entries(src.byCategory || {}).forEach(([key, value]) => {
    if (!VIDEO_MARGIN_CATEGORIES.some(c => c.key === key)) byCategory[key] = clone(value);
  }));
  VIDEO_MARGIN_CATEGORIES.forEach(({ key }) => {
    const x = a.byCategory[key], y = b.byCategory[key];
    if (!x && !y) return;
    if (!x) { byCategory[key] = y; return; }
    if (!y) { byCategory[key] = x; return; }
    byCategory[key] = String(y.updatedAt || "") > String(x.updatedAt || "") ? y : x;
  });
  return mergeUnknown(a, b, { byCategory,
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null });
}

export function normalizePostgameMetadata(input) {
  const games = {};
  Object.entries(isObj(input && input.games) ? input.games : {}).forEach(([gameId, raw]) => {
    if (!gameId) return;
    games[String(gameId).slice(0, 80)] = normalizeGameMeta(raw);
  });
  const deletedGames = {};
  Object.entries(isObj(input && input.deletedGames) ? input.deletedGames : {}).forEach(([id, when]) => {
    if (id && iso(when)) deletedGames[String(id).slice(0, 80)] = when;
  });
  Object.entries(deletedGames).forEach(([id, when]) => {
    if (games[id] && String(games[id].updatedAt || "") <= when) delete games[id];
  });
  const declared = Math.floor(numOrNull(input && input.version) || POSTGAME_SCHEMA_VERSION);
  return withUnknown(isObj(input) ? input : {}, {
    version: Math.max(POSTGAME_SCHEMA_VERSION, Math.min(999, declared)),
    games, deletedGames,
    marginPatterns: normalizeMarginPatterns(input && input.marginPatterns) });
}

export function emptyPostgameMetadata() {
  return { version: POSTGAME_SCHEMA_VERSION, games: {}, deletedGames: {},
    marginPatterns: normalizeMarginPatterns(null) };
}

// Semeia metadados a partir do legado dentro do jogo (videoUrl/offsets),
// sem inventar cortes. updatedAt = o do jogo, deterministico: semear duas
// vezes da o mesmo fragmento (segunda sync continua 0 fragmentos).
export function seedPostgameFromGames(metadata, games) {
  const out = normalizePostgameMetadata(metadata);
  (games || []).forEach(g => {
    if (!g || !g.id || out.games[g.id] || out.deletedGames[g.id]) return;
    const url = sanitizePostgameVideoUrl(g.videoUrl);
    const off = isObj(g.videoOffsets) ? g.videoOffsets : {};
    const o1 = Math.max(0, Math.round(numOrNull(off[1]) ?? numOrNull(g.videoOffsetSeconds) ?? 0));
    const o2 = Math.max(0, Math.round(numOrNull(off[2]) ?? o1));
    if (!url && !o1 && !o2) return;
    out.games[g.id] = normalizeGameMeta({
      videoUrl: url, videoOffsets: { 1: o1, 2: o2 },
      videoOffsetDefined: { 1: off[1] != null || g.videoOffsetSeconds != null,
        2: off[2] != null },
      localMp4: g.videoLocal || null,
      clips: {}, deletedClips: {}, updatedAt: iso(g.updatedAt)
    });
  });
  return out;
}

// Aplica um patch de configuracao carimbando SO os campos que mudaram.
// E o ponto unico de escrita da UI (writePostgameVideo): apagar link ou
// MP4 grava tombstone versionado; remover ponto de calibracao grava
// tombstone por ID; guardar seleccoes/cortes nao carimba margens nem
// offsets, por isso nao pisa a configuracao do outro aparelho.
export function applyPostgamePatch(prevRaw, patch, now) {
  const prev = normalizeGameMeta(prevRaw);
  const p = isObj(patch) ? patch : {};
  const stamp = iso(now) || new Date().toISOString();
  const versions = { ...prev.fieldVersions };
  const nextRaw = { ...prev, ...p };
  if ("videoUrl" in p || "privacyConfirmedAt" in p) {
    const nextVideo = parseYouTubeUrl(p.videoUrl ?? prev.videoUrl);
    const nextUrl = nextVideo ? nextVideo.url : sanitizePostgameVideoUrl(p.videoUrl ?? "");
    if (nextUrl !== prev.videoUrl ||
        (p.privacyConfirmedAt ?? null) !== prev.privacyConfirmedAt)
      versions.video = { updatedAt: stamp, deleted: !nextUrl };
  }
  if (isObj(p.videoOffsets)) {
    [1, 2].forEach(part => {
      const value = Math.max(0, Math.round(numOrNull(p.videoOffsets[part]) || 0));
      const declared = isObj(p.videoOffsetDefined) ? p.videoOffsetDefined[part] : undefined;
      if (value !== prev.videoOffsets[part] || declared === true)
        versions["offset" + part] = { updatedAt: stamp, deleted: false };
    });
  }
  if (isObj(p.margins)) {
    const nextMargins = normalizeVideoMargins(p.margins);
    VIDEO_MARGIN_CATEGORIES.forEach(({ key }) => {
      if (nextMargins[key].before !== prev.margins[key].before ||
          nextMargins[key].after !== prev.margins[key].after)
        versions["margin:" + key] = { updatedAt: stamp, deleted: false };
    });
  }
  if ("localMp4" in p) {
    const nextMp4 = normalizeLocalMp4Reference(p.localMp4);
    if (JSON.stringify(nextMp4) !== JSON.stringify(prev.localMp4))
      versions.localMp4 = { updatedAt: stamp, deleted: !nextMp4 };
  }
  const tombstones = { ...prev.deletedCalibrationPoints };
  if (Array.isArray(p.calibrationPoints)) {
    const nextIds = new Set(normalizeCalibrationPoints(p.calibrationPoints)
      .map(point => point.id));
    prev.calibrationPoints.forEach(point => {
      if (!nextIds.has(point.id)) tombstones[point.id] = stamp;
    });
    // Re-adicionar explicitamente um ponto limpa o tombstone dele.
    nextIds.forEach(id => { delete tombstones[id]; });
  }
  return normalizeGameMeta({ ...nextRaw, fieldVersions: versions,
    deletedCalibrationPoints: tombstones, updatedAt: stamp });
}

// Escolhe o lado vencedor de um campo: versao do campo manda; sem versao
// (legado) usa o updatedAt do jogo. Empate: tombstone vence, depois o
// lado com conteudo.
function fieldWinner(a, b, key, hasContent) {
  const va = a.fieldVersions[key], vb = b.fieldVersions[key];
  const ta = (va && va.updatedAt) || a.updatedAt || "";
  const tb = (vb && vb.updatedAt) || b.updatedAt || "";
  if (ta !== tb) return ta > tb ? a : b;
  const da = !!(va && va.deleted), db = !!(vb && vb.deleted);
  if (da !== db) return da ? a : b;
  if (hasContent) {
    const ca = hasContent(a), cb = hasContent(b);
    if (ca !== cb) return ca ? a : b;
  }
  return a;
}
function mergedFieldVersions(a, b) {
  const out = {};
  [...new Set([...Object.keys(a.fieldVersions), ...Object.keys(b.fieldVersions)])].forEach(key => {
    const va = a.fieldVersions[key], vb = b.fieldVersions[key];
    if (!va && !vb) return;
    if (!va) { out[key] = vb; return; }
    if (!vb) { out[key] = va; return; }
    if (va.updatedAt !== vb.updatedAt) { out[key] = va.updatedAt > vb.updatedAt ? va : vb; return; }
    out[key] = va.deleted ? va : vb;
  });
  return out;
}

function mergeGameMeta(local, remote) {
  const a = normalizeGameMeta(local), b = normalizeGameMeta(remote);
  const newer = String(b.updatedAt || "") > String(a.updatedAt || "") ? b : a;
  const older = newer === b ? a : b;
  const deletedClips = { ...a.deletedClips };
  Object.entries(b.deletedClips).forEach(([id, when]) => {
    if (!deletedClips[id] || when > deletedClips[id]) deletedClips[id] = when;
  });
  const clips = {};
  [...Object.values(a.clips), ...Object.values(b.clips)].forEach(c => {
    const prev = clips[c.id];
    if (!prev || String(c.updatedAt || "") > String(prev.updatedAt || "")) clips[c.id] = clone(c);
  });
  Object.entries(deletedClips).forEach(([id, when]) => {
    if (clips[id] && String(clips[id].updatedAt || "") <= when) delete clips[id];
  });
  // Prioridade 3: configuracao funde POR CAMPO com versoes/tombstones.
  // Apagar link/MP4 propaga; offset zero versionado vence o antigo;
  // margens do Mac sobrevivem a seleccao nova do iPad e vice-versa.
  const videoWinner = fieldWinner(a, b, "video", m => !!m.videoUrl);
  const videoDeleted = !!(videoWinner.fieldVersions.video &&
    videoWinner.fieldVersions.video.deleted);
  const offsetWinner1 = fieldWinner(a, b, "offset1", m => !!(m.videoOffsetDefined && m.videoOffsetDefined[1]));
  const offsetWinner2 = fieldWinner(a, b, "offset2", m => !!(m.videoOffsetDefined && m.videoOffsetDefined[2]));
  const mp4Winner = fieldWinner(a, b, "localMp4", m => !!m.localMp4);
  const mp4Deleted = !!(mp4Winner.fieldVersions.localMp4 &&
    mp4Winner.fieldVersions.localMp4.deleted);
  const mergedMargins = {};
  VIDEO_MARGIN_CATEGORIES.forEach(({ key }) => {
    mergedMargins[key] = { ...fieldWinner(a, b, "margin:" + key).margins[key] };
  });
  const deletedCalibrationPoints = { ...a.deletedCalibrationPoints };
  Object.entries(b.deletedCalibrationPoints).forEach(([id, when]) => {
    if (!deletedCalibrationPoints[id] || when > deletedCalibrationPoints[id])
      deletedCalibrationPoints[id] = when;
  });
  const calibrationPoints = normalizeCalibrationPoints([
    ...a.calibrationPoints, ...b.calibrationPoints])
    .filter(point => !deletedCalibrationPoints[point.id] ||
      String(point.updatedAt || "") > deletedCalibrationPoints[point.id]);
  return mergeUnknown(older, newer, {
    videoUrl: videoDeleted ? "" : (videoWinner.videoUrl || ""),
    videoProvider: videoDeleted ? "" : (videoWinner.videoProvider || ""),
    videoId: videoDeleted ? "" : (videoWinner.videoId || ""),
    playlistId: videoDeleted ? "" : (videoWinner.playlistId || ""),
    privacyConfirmedAt: videoDeleted ? null : (videoWinner.privacyConfirmedAt || null),
    privacyConfirmedFor: videoDeleted ? "" : (videoWinner.privacyConfirmedFor || ""),
    videoOffsets: { 1: offsetWinner1.videoOffsets[1], 2: offsetWinner2.videoOffsets[2] },
    videoOffsetDefined: {
      1: !!(offsetWinner1.videoOffsetDefined && offsetWinner1.videoOffsetDefined[1]),
      2: !!(offsetWinner2.videoOffsetDefined && offsetWinner2.videoOffsetDefined[2])
    },
    calibrationPoints,
    deletedCalibrationPoints,
    margins: normalizeVideoMargins(mergedMargins),
    fieldVersions: mergedFieldVersions(a, b),
    localMp4: mp4Deleted ? null : (mp4Winner.localMp4 || null),
    clips, deletedClips,
    // Registos de exportacao fundem por ID: o iPad recebe o historico do
    // Mac sem duplicar e sem o video sair do Mac.
    exports: normalizeExportRecords([...a.exports, ...b.exports]),
    // Analise local: definicoes/execucoes/sugestoes fundem por ID; o MP4,
    // frames e audio ficam no Mac e nunca entram no fragmento.
    localAnalysis: mergeLocalAnalysis(a.localAnalysis, b.localAnalysis),
    // POC Nvidia: definicoes/execucoes/sugestoes fundem por ID; chave e
    // frames nunca entram no fragmento.
    nvidiaPoc: mergeNvidiaPoc(a.nvidiaPoc, b.nvidiaPoc),
    // Tracking POC: execucoes/trilhos anonimos e identidade manual fundem
    // por ID; frames e MP4 nunca entram no fragmento.
    trackingPoc: mergeTrackingPoc(a.trackingPoc, b.trackingPoc),
    // Seleccoes fundem por ID: a mais recente vence uma vez; tombstone
    // apaga e nao ressuscita a partir de copia antiga do outro aparelho.
    selections: (() => {
      const deletedSelections = { ...a.deletedSelections };
      Object.entries(b.deletedSelections).forEach(([id, when]) => {
        if (!deletedSelections[id] || when > deletedSelections[id])
          deletedSelections[id] = when;
      });
      return normalizeClipSelections([...a.selections, ...b.selections])
        .filter(selection => !deletedSelections[selection.id] ||
          String(selection.updatedAt || "") > deletedSelections[selection.id]);
    })(),
    deletedSelections: (() => {
      const out = { ...a.deletedSelections };
      Object.entries(b.deletedSelections).forEach(([id, when]) => {
        if (!out[id] || when > out[id]) out[id] = when;
      });
      return out;
    })(),
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null
  });
}

export function mergePostgameMetadata(local, remote) {
  const a = normalizePostgameMetadata(local), b = normalizePostgameMetadata(remote);
  const deletedGames = { ...a.deletedGames };
  Object.entries(b.deletedGames).forEach(([id, when]) => {
    if (!deletedGames[id] || when > deletedGames[id]) deletedGames[id] = when;
  });
  const games = {};
  [...Object.keys(a.games), ...Object.keys(b.games)].forEach(id => {
    if (games[id]) return;
    games[id] = mergeGameMeta(a.games[id], b.games[id]);
  });
  Object.entries(deletedGames).forEach(([id, when]) => {
    if (games[id] && String(games[id].updatedAt || "") <= when) delete games[id];
  });
  const merged = {
    version: Math.max(a.version || POSTGAME_SCHEMA_VERSION,
      b.version || POSTGAME_SCHEMA_VERSION),
    games, deletedGames,
    marginPatterns: mergeMarginPatterns(a.marginPatterns, b.marginPatterns) };
  return mergeUnknown(
    String(b.updatedAt || "") > String(a.updatedAt || "") ? a : b,
    String(b.updatedAt || "") > String(a.updatedAt || "") ? b : a, merged);
}

// Prioridade 6: apagar atleta/jogo limpa tambem o pos-jogo. Cortes ficam
// como registo de equipa/lance, mas sem nome, numero, CIPA, identidade
// manual, filtro de atleta ou nome em ficheiro/exportacao. Jogo apagado
// perde link, MP4, calibracao, cortes, seleccoes e POCs; fica tombstone.
const foldIdentity = v => String(v || "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const escapeRegExp = v => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function identityNameList(cipa, names, metadata) {
  const out = new Set();
  const add = v => { const name = String(v || "").trim(); if (name) out.add(name); };
  (Array.isArray(names) ? names : names ? [names] : []).forEach(add);
  const key = String(cipa || "");
  Object.values((metadata && metadata.games) || {}).forEach(meta => {
    Object.values(meta.clips || {}).forEach(clip => {
      [clip.athlete, clip.counterpart, clip.originalAthlete,
       clip.sourceSnapshot && clip.sourceSnapshot.athlete,
       clip.sourceSnapshot && clip.sourceSnapshot.counterpart,
       ...(clip.seven || []), ...(clip.sevenDefesa || [])].forEach(person => {
        if (person && String(person.cipa || "") === key) add(person.nome);
      });
    });
    ((meta.trackingPoc && meta.trackingPoc.runs) || []).forEach(run =>
      (run.tracks || []).forEach(track => {
        const id = track.manualIdentity;
        if (id && String(id.cipa || "") === key) add(id.nome);
      }));
  });
  return [...out];
}
function scrubIdentityText(text, cipa, names) {
  let out = String(text || "");
  if (!out) return out;
  names.forEach(name => {
    out = out.replace(new RegExp(escapeRegExp(name), "gi"), "atleta apagada");
    const slug = foldIdentity(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (slug) out = out.replace(new RegExp(escapeRegExp(slug), "gi"), "atleta-apagada");
  });
  const key = String(cipa || "");
  if (key) out = out.replace(
    new RegExp("(^|[^A-Za-z0-9])" + escapeRegExp(key) + "(?=$|[^A-Za-z0-9])", "g"),
    "$1atleta-apagada");
  return out;
}
function scrubUnknownIdentity(value, cipa, names) {
  if (typeof value === "string") return scrubIdentityText(value, cipa, names);
  if (Array.isArray(value))
    return value.map(item => scrubUnknownIdentity(item, cipa, names));
  if (!isObj(value)) return value;
  const isPerson = String(value.cipa || "") === String(cipa || "") ||
    names.some(name => foldIdentity(value.nome || value.name || value.jogadora) ===
      foldIdentity(name));
  const out = {};
  Object.entries(value).forEach(([key, item]) => {
    if (isPerson && ["cipa", "nome", "name", "jogadora", "numero", "number",
      "fotoUrl", "photoUrl"].includes(key)) return;
    if (key === "cipa" && String(item || "") === String(cipa || "")) return;
    out[key] = scrubUnknownIdentity(item, cipa, names);
  });
  return out;
}
export function scrubPostgameAthlete(metadata, cipa, names, deletedAt) {
  const key = String(cipa || "");
  const out = normalizePostgameMetadata(metadata);
  if (!key) return out;
  const nameList = identityNameList(key, names, out);
  const stamp = iso(deletedAt);
  const personMatches = person => !!person &&
    (String(person.cipa || "") === key ||
     nameList.some(name => foldIdentity(person.nome) === foldIdentity(name)));
  const scrubPerson = person => personMatches(person) ? null : person;
  const scrubSeven = seven => (seven || []).filter(person => !personMatches(person));
  const text = value => scrubIdentityText(value, key, nameList);
  Object.values(out.games).forEach(meta => {
    const before = JSON.stringify(meta);
    meta.calibrationPoints = (meta.calibrationPoints || []).map(point => ({
      ...point, label: text(point.label) }));
    Object.values(meta.clips || {}).forEach(clip => {
      const clipBefore = JSON.stringify(clip);
      clip.athlete = scrubPerson(clip.athlete);
      clip.counterpart = scrubPerson(clip.counterpart);
      clip.originalAthlete = scrubPerson(clip.originalAthlete);
      clip.seven = scrubSeven(clip.seven);
      clip.sevenDefesa = scrubSeven(clip.sevenDefesa);
      clip.label = text(clip.label);
      clip.outcome = text(clip.outcome);
      clip.confidenceReasons = (clip.confidenceReasons || []).map(text);
      if (clip.sourceSnapshot) {
        clip.sourceSnapshot.athlete = scrubPerson(clip.sourceSnapshot.athlete);
        clip.sourceSnapshot.counterpart = scrubPerson(clip.sourceSnapshot.counterpart);
        clip.sourceSnapshot.outcome = text(clip.sourceSnapshot.outcome);
      }
      Object.assign(clip, scrubUnknownIdentity(clip, key, nameList));
      if (stamp && JSON.stringify(clip) !== clipBefore &&
          String(clip.updatedAt || "") < stamp) clip.updatedAt = stamp;
    });
    meta.exports = (meta.exports || []).map(record => ({
      ...record,
      files: (record.files || []).map(text),
      trainingFile: text(record.trainingFile),
      timestampsFile: text(record.timestampsFile),
      stoppedReason: text(record.stoppedReason),
      failedClips: (record.failedClips || []).map(f => ({ ...f, error: text(f.error) }))
    }));
    meta.selections = (meta.selections || []).map(selection => {
      const filters = { ...(selection.filters || {}) };
      ["athlete", "search", "seven"].forEach(field => {
        if (filters[field] && text(filters[field]) !== filters[field])
          delete filters[field];
      });
      return { ...selection, name: text(selection.name), filters };
    });
    [meta.localAnalysis, meta.nvidiaPoc].forEach(block => {
      if (!block) return;
      Object.values(block.suggestions || {}).forEach(suggestion => {
        suggestion.reason = text(suggestion.reason);
        suggestion.evidence = (suggestion.evidence || []).map(item => ({
          ...item, label: text(item.label) }));
      });
      (block.runs || []).forEach(run => {
        run.warnings = (run.warnings || []).map(text);
        run.error = text(run.error);
        if (run.verdict) run.verdict = text(run.verdict);
      });
    });
    if (meta.trackingPoc) (meta.trackingPoc.runs || []).forEach(run => {
      (run.tracks || []).forEach(track => {
        if (personMatches(track.manualIdentity)) track.manualIdentity = null;
        track.label = text(track.label);
      });
      if (run.metrics) run.metrics.manuallyIdentifiedTracks =
        (run.tracks || []).filter(track => track.manualIdentity).length;
      run.verdict = text(run.verdict);
      run.warnings = (run.warnings || []).map(text);
      run.error = text(run.error);
    });
    const keepVideoUrl = meta.videoUrl, keepPlaylistId = meta.playlistId;
    Object.assign(meta, scrubUnknownIdentity(meta, key, nameList));
    meta.videoUrl = keepVideoUrl; meta.playlistId = keepPlaylistId;
    if (stamp && JSON.stringify(meta) !== before &&
        String(meta.updatedAt || "") < stamp) meta.updatedAt = stamp;
  });
  return normalizePostgameMetadata(out);
}
const applyDeletionsCache = new WeakMap();
export function applyPostgameDeletions(metadata, deletions) {
  const d = isObj(deletions) ? deletions : {};
  const signature = JSON.stringify([
    Object.entries(isObj(d.deletedGames) ? d.deletedGames : {}).sort(),
    Object.entries(isObj(d.deletedAtletas) ? d.deletedAtletas : {}).sort(),
    isObj(d.athleteNames) ? Object.keys(d.athleteNames).sort() : []
  ]);
  if (metadata && typeof metadata === "object") {
    const cached = applyDeletionsCache.get(metadata);
    if (cached && cached.signature === signature) return cached.out;
  }
  let out = normalizePostgameMetadata(metadata);
  Object.entries(isObj(d.deletedGames) ? d.deletedGames : {}).forEach(([id, when]) => {
    if (!id || !iso(when)) return;
    const gameId = String(id).slice(0, 80);
    if (!out.deletedGames[gameId] || when > out.deletedGames[gameId])
      out.deletedGames[gameId] = when;
    delete out.games[gameId];
  });
  const namesByCipa = isObj(d.athleteNames) ? d.athleteNames : {};
  Object.entries(isObj(d.deletedAtletas) ? d.deletedAtletas : {}).forEach(([cipa, when]) => {
    out = scrubPostgameAthlete(out, cipa, namesByCipa[cipa] || [], when);
  });
  if (metadata && typeof metadata === "object")
    applyDeletionsCache.set(metadata, { signature, out });
  if (out && typeof out === "object")
    applyDeletionsCache.set(out, { signature, out });
  return out;
}

export function postgameSummary(metadata) {
  const m = normalizePostgameMetadata(metadata);
  const gameIds = Object.keys(m.games);
  return {
    games: gameIds.length,
    withVideo: gameIds.filter(id => m.games[id].videoUrl).length,
    clips: gameIds.reduce((n, id) => n + Object.keys(m.games[id].clips).length, 0),
    proposedClips: gameIds.reduce((n, id) => n +
      Object.values(m.games[id].clips).filter(c => c.status === "proposto").length, 0),
    confirmedClips: gameIds.reduce((n, id) => n +
      Object.values(m.games[id].clips).filter(c => c.status === "confirmado").length, 0),
    rejectedClips: gameIds.reduce((n, id) => n +
      Object.values(m.games[id].clips).filter(c => c.status === "rejeitado").length, 0),
    marginPatternCategories: Object.keys(m.marginPatterns.byCategory).length,
    deletedClips: gameIds.reduce((n, id) => n + Object.keys(m.games[id].deletedClips).length, 0),
    calibrated: gameIds.filter(id => m.games[id].calibrationPoints.length).length,
    withLocalMp4: gameIds.filter(id => m.games[id].localMp4).length,
    exports: gameIds.reduce((n, id) => n + m.games[id].exports.length, 0),
    exportedClips: gameIds.reduce((n, id) => n +
      m.games[id].exports.reduce((k, e) => k + (e.exportedClips || 0), 0), 0),
    localAnalysisRuns: gameIds.reduce((n, id) => n + m.games[id].localAnalysis.runs.length, 0),
    localAnalysisSuggestions: gameIds.reduce((n, id) => n +
      Object.values(m.games[id].localAnalysis.suggestions)
        .filter(x => x.status === "proposta").length, 0),
    nvidiaPocRuns: gameIds.reduce((n, id) => n + m.games[id].nvidiaPoc.runs.length, 0),
    nvidiaPocSuggestions: gameIds.reduce((n, id) => n +
      Object.values(m.games[id].nvidiaPoc.suggestions)
        .filter(x => x.status === "proposta").length, 0),
    trackingPocRuns: gameIds.reduce((n, id) => n + m.games[id].trackingPoc.runs.length, 0),
    trackingPocTracks: gameIds.reduce((n, id) => n +
      m.games[id].trackingPoc.runs.reduce((k, run) => k + run.tracks.length, 0), 0),
    trackingPocIdentified: gameIds.reduce((n, id) => n +
      m.games[id].trackingPoc.runs.reduce((k, run) => k +
        run.tracks.filter(track => track.manualIdentity).length, 0), 0),
    selections: gameIds.reduce((n, id) => n + m.games[id].selections.length, 0),
    selectedClips: gameIds.reduce((n, id) => n +
      m.games[id].selections.reduce((k, s) => k + s.clipIds.length, 0), 0)
  };
}
export function postgameSummaryText(metadata) {
  const s = postgameSummary(metadata);
  return s.games + " jogo(s) com metadados pós-jogo · " + s.withVideo +
    " com vídeo ligado · " + s.calibrated + " calibrado(s) · " +
    s.withLocalMp4 + " com referência MP4 local · " + s.clips + " corte(s) registado(s)";
}

// Ambito de escrita por papel. "meta" e partilhado so para preferencias;
// tombstones/equipas dentro do meta continuam proibidos no Mac (ver
// assessRoleWrite). Tudo o resto e do iPad.
export const POSTGAME_WRITABLE_KINDS = Object.freeze(["posjogo", "meta"]);
export function roleWriteScopeText(role) {
  if (role === "postgame")
    return "Este aparelho (Mac) só devolve metadados pós-jogo: YouTube, offsets, calibração, margens, padrões de margem, referência MP4 local, timestamps, estados de revisão, registos de exportação, selecções de consulta, sugestões/medição da análise local e resumo do POC de tracking anónimo parcial. O ficheiro MP4 nunca vai para a Drive; jogos, eventos, atletas e treinos são escritos no iPad.";
  if (role === "live")
    return "Este aparelho (iPad) escreve jogos, eventos, atletas, treinos e metadados pós-jogo.";
  return "Papel por escolher: sem âmbito de escrita definido.";
}

const KIND_LABELS = {
  jogo: "jogos/eventos", atletas: "atletas", treinos: "treinos",
  fap: "dados FAP", meta: "preferências/apagamentos", posjogo: "metadados pós-jogo"
};

// baseline: {key: checksum} da ultima sincronizacao deste aparelho, ou
// null. localFragments: [{key,kind,checksum}] do estado local actual.
// Sem baseline (primeira sync/upgrade) nao se bloqueia por diff: quem
// chama usa a heuristica de edicoes locais mais recentes que o remoto.
export function changedFragmentKeys(baseline, localFragments) {
  if (!baseline || typeof baseline !== "object") return null;
  const now = new Map((localFragments || []).map(f => [f.key, f]));
  const changed = [];
  now.forEach((f, key) => { if (baseline[key] !== f.checksum) changed.push(f); });
  Object.keys(baseline).forEach(key => {
    if (!now.has(key)) changed.push({ key, kind: key.split(":")[0], checksum: null, removed: true });
  });
  return changed;
}

function newTombstones(local, remote) {
  const out = [];
  ["deletedGames", "deletedTreinos", "deletedAtletas"].forEach(field => {
    Object.entries((local && local[field]) || {}).forEach(([id, when]) => {
      const r = remote && remote[field] && remote[field][id];
      if (!r || String(when) > String(r)) out.push(field + ":" + id);
    });
  });
  // Apagar um JOGO tambem nao e metadado pos-jogo: tombstone novo em
  // posjogo.deletedGames bloqueia igual. Apagar cortes/seleccoes e
  // pos-jogo legitimo e nao entra aqui.
  const localDeleted = (local && local.posjogo && local.posjogo.deletedGames) || {};
  const remoteDeleted = (remote && remote.posjogo && remote.posjogo.deletedGames) || {};
  Object.entries(localDeleted).forEach(([id, when]) => {
    const r = remoteDeleted[id];
    if (!r || String(when) > String(r)) out.push("posjogo.deletedGames:" + id);
  });
  return out;
}

// Igualdade canonica para comparar fragmento local com a copia da Drive
// sem depender da ordem das chaves.
function stableText(value) {
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stableText).join(",") + "]";
  return "{" + Object.keys(value).filter(k => value[k] !== undefined).sort()
    .map(k => JSON.stringify(k) + ":" + stableText(value[k])).join(",") + "}";
}
const sameContent = (a, b) => stableText(a ?? null) === stableText(b ?? null);

// Jogo local igual ao da Drive excepto carimbo/espelho de video/derivados:
// nao e edicao do Mac. E o caso envenenado por versoes antigas, em que
// guardar video/cortes chamava save e mexia so no updatedAt do jogo.
function gameEquivalent(localGame, remoteGame) {
  if (!localGame || !remoteGame) return false;
  const strip = g => {
    const c = { ...(g || {}) };
    delete c.updatedAt; delete c.videoUrl; delete c.videoOffsets;
    delete c.videoOffsetSeconds; delete c.videoLocal;
    delete c.derivedKey; delete c.derivedRevision;
    return c;
  };
  return sameContent(strip(localGame), strip(remoteGame));
}

// Um fragmento proibido alterado desde a baseline so bloqueia se o
// conteudo local tambem difere da Drive. Se ja e igual ao remoto (ex.:
// so updatedAt mexido por guardar pos-jogo numa versao antiga, ou o
// iPad ja gravou o mesmo), nao ha nada proibido para devolver.
function fragmentEquivalentToRemote(fragment, remoteStore) {
  if (!fragment || !remoteStore) return false;
  const data = fragment.data || {};
  if (fragment.kind === "jogo") {
    const remoteGame = (remoteStore.games || [])
      .find(g => g && g.id === fragment.key.slice(5));
    return gameEquivalent(data.game, remoteGame);
  }
  if (fragment.kind === "atletas")
    return sameContent(data.atletas || {}, remoteStore.atletas || {});
  if (fragment.kind === "treinos")
    return sameContent(data.treinos || [], remoteStore.treinos || []);
  if (fragment.kind === "fap")
    return sameContent(data.fap || null, remoteStore.fap || null);
  return false;
}

// Campos do fragmento meta que NAO sao preferencias: o Mac nunca os
// devolve. O plano de escrita reconstroi o meta com estes campos da
// Drive + preferencias locais; aqui detecta-se a tentativa para avisar
// em vez de descartar em silencio.
export const META_FORBIDDEN_FIELDS = Object.freeze([
  "minhaEquipa", "equipas", "deletedGames", "deletedTreinos",
  "deletedAtletas"]);
export function metaForbiddenDiffs(localStore, remoteStore) {
  if (!localStore || !remoteStore) return [];
  const diffs = [];
  META_FORBIDDEN_FIELDS.forEach(field => {
    const local = field === "minhaEquipa"
      ? String(localStore[field] || "") : (localStore[field] ?? null);
    const remote = field === "minhaEquipa"
      ? String(remoteStore[field] || "") : (remoteStore[field] ?? null);
    if (!sameContent(local, remote)) diffs.push(field);
  });
  return diffs;
}

// Avalia se este aparelho pode gravar o que mudou localmente.
// Entradas: role, baseline, localFragments, localStore, remoteStore,
// pendingLocal (ha alteracoes locais por enviar neste aparelho).
export function assessRoleWrite(input) {
  const o = input || {};
  const role = o.role === "postgame" ? "postgame" : o.role === "live" ? "live" : null;
  const blockers = [], warnings = [];
  if (!role) {
    blockers.push("Papel deste aparelho por escolher: sem âmbito de escrita, nada é gravado.");
    return { ok: false, blockers, warnings, changed: [] };
  }
  if (role === "live") return { ok: true, blockers, warnings, changed: [] };
  const changed = changedFragmentKeys(o.baseline, o.localFragments);
  if (changed) {
    const forbidden = changed.filter(f =>
      !POSTGAME_WRITABLE_KINDS.includes(f.kind) &&
      !fragmentEquivalentToRemote(f, o.remoteStore));
    if (forbidden.length) {
      const kinds = [...new Set(forbidden.map(f => KIND_LABELS[f.kind] || f.kind))].join(", ");
      blockers.push("Âmbito de escrita do Mac: alteraste " + kinds +
        " neste aparelho (" + forbidden.map(f => f.key).join(", ") +
        "). No Pós-jogo só se devolvem metadados de vídeo/cortes; jogos, eventos, atletas e treinos escrevem-se no iPad (Ao vivo). Nada foi gravado. Sincroniza no iPad ou desfaz a alteração aqui.");
    }
  } else if (o.pendingLocal) {
    // Sem baseline valida (primeira sync, upgrade ou migracao por fazer)
    // e com alteracoes locais pendentes: heuristica completa. Copia
    // local antiga nao conta; edicao nova/mais recente que a Drive conta.
    const edits = localEditsBeyondRemote(o.localStore, o.remoteStore);
    if (edits.length)
      blockers.push("Âmbito de escrita do Mac: edições de jogos/atletas/treinos/FAP neste aparelho que a Drive não tem (" +
        edits.join(", ") + "). No Pós-jogo só se devolvem metadados de vídeo/cortes; escreve jogos e eventos no iPad (Ao vivo). Nada foi gravado.");
  }
  const tombs = newTombstones(o.localStore, o.remoteStore);
  if (tombs.length)
    blockers.push("Âmbito de escrita do Mac: apagamentos marcados neste aparelho (" +
      tombs.join(", ") + ") não são devolvidos pelo Pós-jogo. Apaga no iPad (Ao vivo). Nada foi gravado.");
  const metaDiffs = metaForbiddenDiffs(o.localStore, o.remoteStore)
    .filter(field => !field.startsWith("deleted"));
  if (metaDiffs.length && o.pendingLocal)
    warnings.push("Âmbito de escrita do Mac: " + metaDiffs.join(", ") +
      " neste aparelho difere da Drive e não é devolvido pelo Pós-jogo; fica o valor da Drive. Muda no iPad (Ao vivo) se for intencional.");
  return { ok: blockers.length === 0, blockers, warnings, changed: changed || [] };
}

// Heuristica sem baseline: edicoes locais que o remoto nao tem (entidade
// nova ou mais recente que a copia da Drive). Copia local antiga (Drive
// mais nova) nao conta: e adopcao, nao edicao do Mac.
export function localEditsBeyondRemote(localStore, remoteStore) {
  const edits = [];
  const remoteGames = new Map(((remoteStore && remoteStore.games) || []).map(g => [g && g.id, g]));
  ((localStore && localStore.games) || []).forEach(g => {
    if (!g || !g.id || g.teste) return;
    const r = remoteGames.get(g.id);
    if (!r) { if ((g.events || []).length || g.finished) edits.push("jogo:" + g.id); return; }
    if (gameEquivalent(g, r)) return;
    const remoteEventIds = new Set((r.events || []).map(e => e && e.id).filter(Boolean));
    const newEvents = (g.events || []).filter(e => e && e.id && !remoteEventIds.has(e.id));
    if (newEvents.length && String(g.updatedAt || "") >= String(r.updatedAt || ""))
      edits.push("jogo:" + g.id + " (" + newEvents.length + " evento(s) novo(s))");
    else if (String(g.updatedAt || "") > String(r.updatedAt || ""))
      edits.push("jogo:" + g.id);
    const deletedIds = new Set(g.deletedEventIds || []);
    const remoteDeleted = new Set(r.deletedEventIds || []);
    if ([...deletedIds].some(id => !remoteDeleted.has(id))) edits.push("jogo:" + g.id + " (evento apagado)");
  });
  const remoteTreinos = new Map(((remoteStore && remoteStore.treinos) || []).map(t => [t && t.id, t]));
  ((localStore && localStore.treinos) || []).forEach(t => {
    if (!t || !t.id) return;
    const r = remoteTreinos.get(t.id);
    if (!r || String(t.updatedAt || "") > String(r.updatedAt || "")) edits.push("treinos:" + t.id);
  });
  const remoteAtletas = (remoteStore && remoteStore.atletas) || {};
  Object.entries((localStore && localStore.atletas) || {}).forEach(([cipa, a]) => {
    if (!a || (localStore.deletedAtletas || {})[cipa]) return;
    const r = remoteAtletas[cipa];
    if (!r) { edits.push("atletas:" + cipa); return; }
    const strip = x => { const c = { ...(x || {}) };
      if (c.dataNascimento) { c.anoNascimento = c.anoNascimento || String(c.dataNascimento).slice(0, 4); delete c.dataNascimento; }
      return c; };
    if (!sameContent(strip(a), strip(r)) &&
        String(a.updatedAt || a.posicaoEditadaEm || "") >
          String(r.updatedAt || r.posicaoEditadaEm || ""))
      edits.push("atletas:" + cipa);
  });
  const fapStamp = f => String((f && (f.actualizado || f.updatedAt || f.dataRecolha)) || "");
  if (localStore && localStore.fap && localStore.fap.escaloes &&
      remoteStore && remoteStore.fap && remoteStore.fap.escaloes &&
      !sameContent(localStore.fap, remoteStore.fap) &&
      fapStamp(localStore.fap) > fapStamp(remoteStore.fap))
    edits.push("fap");
  return [...new Set(edits)];
}

export const HandballPostgameSync = Object.freeze({
  sanitizePostgameVideoUrl, parseYouTubeUrl, youtubeTimestampUrl,
  VIDEO_MARGIN_CATEGORIES, DEFAULT_VIDEO_MARGINS, normalizeVideoMargins,
  videoMarginCategory, videoMarginForEvent, eventPartAndSecond, eventVideoWindow,
  normalizeCalibrationPoints, calibrationSummary, normalizeLocalMp4Reference,
  AUTOMATIC_CLIP_CATEGORIES, normalizeAutomaticClip, normalizeMarginPatterns,
  normalizeExportRecord, normalizeExportRecords,
  MY_CLIP_SELECTION_ID, normalizeClipSelection, mergeClipSelections, normalizeClipSelections,
  normalizeLocalAnalysisSettings, normalizeAnalysisEvaluations,
  normalizeLocalAnalysisRun,
  normalizeLocalAnalysisRuns, normalizeLocalAnalysisSuggestion,
  normalizeLocalAnalysisSuggestions, normalizeLocalAnalysis,
  normalizeNvidiaPocSettings, normalizeNvidiaPocRun,
  normalizeNvidiaPocRuns, normalizeNvidiaPoc,
  TRACKING_COURT_ZONES, TRACKING_MANUAL_REVIEW_STATUSES,
  trackingManualTruth, normalizeTrackingPocSettings,
  normalizeTrackingPocRun, normalizeTrackingPocRuns, normalizeTrackingPoc,
  VIDEO_FIELD_KEYS, normalizeFieldVersions, normalizeDeletedCalibrationPoints,
  privacyConfirmationKey, validateVideoOffsets, applyPostgamePatch,
  normalizePostgameMetadata, emptyPostgameMetadata,
  seedPostgameFromGames, mergePostgameMetadata, scrubPostgameAthlete,
  applyPostgameDeletions, POSTGAME_SCHEMA_VERSION, postgameSummary,
  postgameSummaryText, POSTGAME_WRITABLE_KINDS, roleWriteScopeText,
  META_FORBIDDEN_FIELDS, metaForbiddenDiffs, changedFragmentKeys, assessRoleWrite, localEditsBeyondRemote
});
