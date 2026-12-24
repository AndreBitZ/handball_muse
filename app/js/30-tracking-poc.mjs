// handball_muse modulo 30-tracking-poc.mjs - etapa 10 pos-jogo.
// Investigacao de tracking ANONIMO PARCIAL sobre um troco curto do MP4
// local no Mac. Detecta blobs de movimento entre frames e associa-os por
// proximidade/velocidade. Nao reconhece pessoas, nao atribui identidade,
// nao calibra o campo e nao promete posicoes completas: a camara do Andre
// segue a bola com pan/zoom, por isso as coordenadas sao apenas da imagem
// e as zonas do campo fora do enquadramento declarado ficam NAO OBSERVADAS.
// Identidade so entra depois, manualmente, por assignManualIdentity.
// Sem DOM, sem rede e sem upload: frames nunca saem do Mac.
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.100.0";

export const TRACKING_POC_LIMITS = Object.freeze({
  maxDurationSeconds: 60,
  minDurationSeconds: 5,
  maxFrames: 241,
  maxTracks: 40,
  maxDetectionsPerFrame: 24,
  imageColumns: 4,
  imageRows: 3,
  // Prioridade 9: minimos para qualquer veredicto. Trilho de 1 ponto ou
  // curto nao conta como utilizavel, por perfeita que pareca a continuidade.
  minFrames: 20,
  minDurationSeconds: 10,
  minUsableTracks: 4,
  minTrackPoints: 5,
  minTrackSeconds: 2,
  minTrackContinuity: 0.6,
  minReviewedTracks: 4,
  minExpectedTracks: 4,
  minReviewCoverage: 0.5,
  // Interpolacao so fecha falhas curtas e fica marcada estimada; falhas
  // maiores continuam nao observadas, nunca trajectoria inventada.
  maxInterpolatedGapSamples: 2
});
// Versao do algoritmo entra na chave de cache: mudar deteccao/associacao
// invalida resultados antigos em vez de os reutilizar em silencio.
export const TRACKING_ALGORITHM_VERSION = "motion-blob-v2";

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const num = v => (v === null || v === undefined || v === "" ||
  !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = v => Math.max(0, Math.min(1, Number(v) || 0));
const round2 = v => Math.round(v * 100) / 100;
const round3 = v => Math.round(v * 1000) / 1000;
const clone = v => JSON.parse(JSON.stringify(v));
const cleanColor = raw => {
  if (!isObj(raw)) return null;
  const r = num(raw.r), g = num(raw.g), b = num(raw.b);
  if (r === null || g === null || b === null) return null;
  const byte = v => Math.max(0, Math.min(255, Math.round(v)));
  return { r: byte(r), g: byte(g), b: byte(b) };
};
const colorDistance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
const median = values => {
  const list = values.filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  return list.length ? list[Math.floor(list.length / 2)] : null;
};
// Impressao da fonte + definicoes + algoritmo. Nao e hash criptografico do
// MP4 inteiro (caro num jogo completo): nome/tamanho/modificacao/duracao
// bastam para nao reutilizar trilhos de outro ficheiro ou de outras
// definicoes sem avisar. Sem fonte identificavel nao ha chave nem cache.
export function trackingSourceFingerprint(source) {
  if (!isObj(source) || !source.name) return null;
  const name = String(source.name).split(/[\\/]/).pop().slice(0, 180);
  if (!name) return null;
  return { name,
    size: num(source.size) === null ? null : Math.max(0, Math.round(source.size)),
    lastModified: num(source.lastModified),
    durationSeconds: num(source.durationSeconds) === null ? null
      : Math.max(0, Math.round(source.durationSeconds)) };
}
export function trackingCacheKey(source, options = {}) {
  const fingerprint = trackingSourceFingerprint(source);
  if (!fingerprint || fingerprint.size === null) return null;
  const settings = HandballPostgameSync.normalizeTrackingPocSettings(options);
  const raw = [TRACKING_ALGORITHM_VERSION, fingerprint.name, fingerprint.size,
    fingerprint.lastModified ?? "", fingerprint.durationSeconds ?? "",
    settings.startSeconds, settings.durationSeconds,
    settings.sampleIntervalSeconds, settings.sensitivity,
    settings.visibleCourtZones.join(","), settings.visibleCourtZonesEnd.join(",")
  ].join("|");
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < raw.length; i++) {
    h1 = Math.imul(h1 ^ raw.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + raw.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return "trk-" + h1.toString(16).padStart(8, "0") +
    h2.toString(16).padStart(8, "0");
}

export function imageSector(x, y) {
  const col = Math.min(TRACKING_POC_LIMITS.imageColumns - 1,
    Math.max(0, Math.floor(clamp01(x) * TRACKING_POC_LIMITS.imageColumns)));
  const row = Math.min(TRACKING_POC_LIMITS.imageRows - 1,
    Math.max(0, Math.floor(clamp01(y) * TRACKING_POC_LIMITS.imageRows)));
  return String.fromCharCode(65 + col) + String(row + 1);
}
export function allImageSectors() {
  const out = [];
  for (let row = 1; row <= TRACKING_POC_LIMITS.imageRows; row++)
    for (let col = 0; col < TRACKING_POC_LIMITS.imageColumns; col++)
      out.push(String.fromCharCode(65 + col) + row);
  return out;
}

// Plano curto e explicito. Sem consentimento nao ha plano executavel; a UI
// pede confirmacao por execucao e o MP4 fica local, sem upload.
export function buildTrackingPlan(options = {}) {
  const settings = HandballPostgameSync.normalizeTrackingPocSettings(options);
  settings.visibleCourtZones = settings.visibleCourtZones.filter(z =>
    HandballPostgameSync.TRACKING_COURT_ZONES.some(zone => zone.key === z));
  settings.visibleCourtZonesEnd = (settings.visibleCourtZonesEnd || []).filter(z =>
    HandballPostgameSync.TRACKING_COURT_ZONES.some(zone => zone.key === z));
  const warnings = [];
  const durationLimit = num(options.videoDurationSeconds);
  let endSeconds = settings.startSeconds + settings.durationSeconds;
  if (durationLimit !== null && durationLimit >= 0 && endSeconds > durationLimit) {
    endSeconds = Math.max(settings.startSeconds, Math.floor(durationLimit));
    warnings.push("Troço limitado ao fim do MP4 local (" +
      Math.round(durationLimit) + "s).");
  }
  const times = [];
  for (let t = settings.startSeconds; t <= endSeconds + 1e-9;
       t += settings.sampleIntervalSeconds) {
    times.push(round2(t));
    if (times.length >= TRACKING_POC_LIMITS.maxFrames) break;
  }
  if (!settings.visibleCourtZones.length && !settings.visibleCourtZonesEnd.length)
    warnings.push("Sem zonas do campo declaradas como visíveis: Z1–Z8 ficam " +
      "não observadas e só há sectores da imagem.");
  if (!settings.visibleCourtZonesEnd.length)
    warnings.push("Zonas declaradas só no início: com pan/zoom podem sair " +
      "do enquadramento; declara também as zonas no fim do troço.");
  if (options.consent !== true)
    warnings.push("Sem confirmação explícita o POC não corre.");
  return {
    settings, startSeconds: settings.startSeconds, endSeconds,
    durationSeconds: Math.max(0, endSeconds - settings.startSeconds),
    sampleTimes: times, estimatedFrames: times.length,
    consentRequired: true, upload: false, warnings
  };
}

function grayAt(data, index, scale) {
  const value = Number(data[index]) || 0;
  return scale > 1 ? value / 255 : value;
}

// Detecta componentes ligados de movimento entre dois frames em tons de
// cinzento. Movimento global uniforme (pan/zoom) sobe cameraMotion e pode
// rejeitar componentes enormes; nunca vira identidade nem posicao no campo.
export function detectMotionBlobs(previous, current, width, height, options = {}) {
  const w = Math.max(0, Math.round(num(width) || 0));
  const h = Math.max(0, Math.round(num(height) || 0));
  if (!previous || !current || !w || !h ||
      previous.length < w * h || current.length < w * h)
    return { detections: [], cameraMotion: null, changedRatio: null,
      threshold: null, rejectedLargeComponents: 0 };
  let scale = 1;
  for (let i = 0; i < w * h; i += Math.max(1, Math.floor(w * h / 512))) {
    if ((Number(previous[i]) || 0) > 1 || (Number(current[i]) || 0) > 1) {
      scale = 255; break;
    }
  }
  const diffs = new Float32Array(w * h);
  const sampled = [];
  let changedBase = 0;
  for (let i = 0; i < w * h; i++) {
    const diff = Math.abs(grayAt(current, i, scale) - grayAt(previous, i, scale));
    diffs[i] = diff;
    if (i % 7 === 0) sampled.push(diff);
    if (diff >= 0.08) changedBase++;
  }
  sampled.sort((a, b) => a - b);
  const median = sampled.length ? sampled[Math.floor(sampled.length / 2)] : 0;
  const sensitivity = ["baixa", "media", "alta"].includes(options.sensitivity)
    ? options.sensitivity : "media";
  const base = sensitivity === "alta" ? 0.07 : sensitivity === "baixa" ? 0.14 : 0.10;
  const threshold = Math.min(0.30, Math.max(base, median * 2.4));
  const mask = new Uint8Array(w * h);
  let changed = 0;
  for (let i = 0; i < diffs.length; i++) {
    if (diffs[i] >= threshold) { mask[i] = 1; changed++; }
  }
  const changedRatio = changed / Math.max(1, w * h);
  const cameraMotion = clamp01(Math.max(changedBase / Math.max(1, w * h),
    median * 4));
  const visited = new Uint8Array(w * h);
  const detections = [];
  let rejectedLargeComponents = 0;
  const minArea = Math.max(4, Math.round(w * h * 0.0008));
  const maxArea = Math.round(w * h * 0.18);
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || visited[start]) continue;
    const stack = [start];
    visited[start] = 1;
    let area = 0, weightedX = 0, weightedY = 0, weight = 0;
    let minX = w, maxX = 0, minY = h, maxY = 0, strengthSum = 0;
    let colorR = 0, colorG = 0, colorB = 0, colorWeight = 0;
    const colorData = options.colorData &&
      options.colorData.length >= w * h * 4 ? options.colorData : null;
    while (stack.length) {
      const index = stack.pop();
      const x = index % w, y = Math.floor(index / w);
      const strength = diffs[index];
      area++; strengthSum += strength;
      if (colorData) {
        const ci = index * 4;
        colorR += (Number(colorData[ci]) || 0) * strength;
        colorG += (Number(colorData[ci + 1]) || 0) * strength;
        colorB += (Number(colorData[ci + 2]) || 0) * strength;
        colorWeight += strength;
      }
      weightedX += x * strength; weightedY += y * strength; weight += strength;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const neighbours = [];
      if (x > 0) neighbours.push(index - 1);
      if (x + 1 < w) neighbours.push(index + 1);
      if (y > 0) neighbours.push(index - w);
      if (y + 1 < h) neighbours.push(index + w);
      neighbours.forEach(next => {
        if (mask[next] && !visited[next]) {
          visited[next] = 1;
          stack.push(next);
        }
      });
    }
    if (area < minArea) continue;
    if (area > maxArea) { rejectedLargeComponents++; continue; }
    const cx = weight > 0 ? weightedX / weight : (minX + maxX) / 2;
    const cy = weight > 0 ? weightedY / weight : (minY + maxY) / 2;
    const x = clamp01((cx + 0.5) / w), y = clamp01((cy + 0.5) / h);
    const detWidth = (maxX - minX + 1) / w;
    const detHeight = (maxY - minY + 1) / h;
    // Ponto dos pes: centro inferior da caixa. E a referencia de posicao na
    // imagem; o centroide continua a servir a associacao entre frames.
    const footX = x, footY = clamp01(y + detHeight / 2);
    detections.push({
      x: round3(x), y: round3(y),
      width: round3(detWidth), height: round3(detHeight),
      footX: round3(footX), footY: round3(footY),
      footSector: imageSector(footX, footY),
      areaRatio: round3(area / (w * h)),
      strength: round3(clamp01((strengthSum / area) * 2.2)),
      sector: imageSector(x, y),
      // Cor media dos pixels em movimento: sugestao de grupo, nunca equipa.
      color: colorWeight > 0 ? cleanColor({ r: colorR / colorWeight,
        g: colorG / colorWeight, b: colorB / colorWeight }) : null,
      observed: true, estimated: false
    });
  }
  // Diferenca de frames marca sobretudo as arestas dianteira/traseira do
  // mesmo corpo. Fundir componentes proximos com sobreposicao vertical
  // evita contar uma atleta como dois trilhos; atletas muito juntas podem
  // fundir-se, limite assumido e reflectido na largura/qualidade.
  const merged = [];
  detections.sort((a, b) => a.x - b.x || a.y - b.y).forEach(detection => {
    const left = detection.x - detection.width / 2;
    const top = detection.y - detection.height / 2;
    const bottom = detection.y + detection.height / 2;
    const target = merged.find(item => {
      const itemRight = item.x + item.width / 2;
      const itemTop = item.y - item.height / 2;
      const itemBottom = item.y + item.height / 2;
      const overlap = Math.max(0, Math.min(bottom, itemBottom) -
        Math.max(top, itemTop));
      return left - itemRight <= 0.14 &&
        overlap >= Math.min(detection.height, item.height) * 0.45;
    });
    if (!target) { merged.push({ ...detection }); return; }
    const totalArea = target.areaRatio + detection.areaRatio;
    const newLeft = Math.min(target.x - target.width / 2, left);
    const newRight = Math.max(target.x + target.width / 2,
      detection.x + detection.width / 2);
    const newTop = Math.min(target.y - target.height / 2, top);
    const newBottom = Math.max(target.y + target.height / 2, bottom);
    target.x = round3((target.x * target.areaRatio +
      detection.x * detection.areaRatio) / Math.max(0.0001, totalArea));
    target.y = round3((target.y * target.areaRatio +
      detection.y * detection.areaRatio) / Math.max(0.0001, totalArea));
    target.width = round3(newRight - newLeft);
    target.height = round3(newBottom - newTop);
    target.areaRatio = round3(totalArea);
    target.strength = round3(Math.max(target.strength, detection.strength));
    target.sector = imageSector(target.x, target.y);
    target.footX = target.x;
    target.footY = round3(clamp01(target.y + target.height / 2));
    target.footSector = imageSector(target.footX, target.footY);
    if (target.color && detection.color) {
      const wa = Math.max(0.0001, target.areaRatio - detection.areaRatio);
      target.color = cleanColor({
        r: (target.color.r * wa + detection.color.r * detection.areaRatio) / totalArea,
        g: (target.color.g * wa + detection.color.g * detection.areaRatio) / totalArea,
        b: (target.color.b * wa + detection.color.b * detection.areaRatio) / totalArea });
    } else if (detection.color) target.color = detection.color;
  });
  merged.sort((a, b) => b.areaRatio - a.areaRatio || b.strength - a.strength);
  return {
    detections: merged.slice(0, TRACKING_POC_LIMITS.maxDetectionsPerFrame),
    cameraMotion: round3(cameraMotion),
    changedRatio: round3(changedRatio),
    threshold: round3(threshold),
    rejectedLargeComponents
  };
}

function normalizeDetection(raw) {
  if (!isObj(raw)) return null;
  const x = num(raw.x), y = num(raw.y);
  if (x === null || y === null) return null;
  const cx = clamp01(x), cy = clamp01(y);
  const width = clamp01(num(raw.width) ?? 0.04);
  const height = clamp01(num(raw.height) ?? 0.08);
  const footX = clamp01(num(raw.footX) ?? cx);
  const footY = clamp01(num(raw.footY) ?? (cy + height / 2));
  return {
    x: round3(cx), y: round3(cy),
    width: round3(width), height: round3(height),
    footX: round3(footX), footY: round3(footY),
    footSector: /^[A-D][1-3]$/.test(String(raw.footSector || ""))
      ? String(raw.footSector) : imageSector(footX, footY),
    areaRatio: round3(clamp01(num(raw.areaRatio) ?? 0.01)),
    strength: round3(clamp01(num(raw.strength) ?? 0.5)),
    sector: /^[A-D][1-3]$/.test(String(raw.sector || ""))
      ? String(raw.sector) : imageSector(cx, cy),
    color: cleanColor(raw.color),
    observed: raw.estimated !== true, estimated: raw.estimated === true
  };
}

// Sugestao de grupo por cor da camisola: dois grupos anonimos (1/2), sem
// dizer qual e a minha equipa nem quem e a atleta. So sugere com pelo
// menos 4 trilhos utilizaveis com cor, 2 por grupo e separacao clara;
// caso contrario nao sugere nada. Identidade/equipa continuam manuais e
// corrigem a sugestao.
export function suggestColorGroups(tracks) {
  const usable = (Array.isArray(tracks) ? tracks : []).filter(t =>
    t && cleanColor(t.color) && (t.pointCount || 0) >=
      TRACKING_POC_LIMITS.minTrackPoints &&
    ((t.endSecond ?? 0) - (t.startSecond ?? 0)) >=
      TRACKING_POC_LIMITS.minTrackSeconds &&
    (t.continuity ?? 0) >= TRACKING_POC_LIMITS.minTrackContinuity);
  if (usable.length < 4) return { suggested: 0, separation: null, confidence: null };
  let seedA = usable[0], seedB = usable[1], best = -1;
  usable.forEach(a => usable.forEach(b => {
    const d = colorDistance(a.color, b.color);
    if (d > best) { best = d; seedA = a; seedB = b; }
  }));
  if (best < 45) return { suggested: 0, separation: round2(best), confidence: null };
  let centerA = { ...seedA.color }, centerB = { ...seedB.color }, groups = [];
  for (let iteration = 0; iteration < 12; iteration++) {
    groups = usable.map(track => colorDistance(track.color, centerA) <=
      colorDistance(track.color, centerB) ? 1 : 2);
    const next = [1, 2].map(group => {
      const members = usable.filter((_, i) => groups[i] === group);
      if (!members.length) return group === 1 ? centerA : centerB;
      return cleanColor({ r: median(members.map(t => t.color.r)),
        g: median(members.map(t => t.color.g)),
        b: median(members.map(t => t.color.b)) });
    });
    if (JSON.stringify(next) === JSON.stringify([centerA, centerB])) break;
    [centerA, centerB] = next;
  }
  const counts = [1, 2].map(group => groups.filter(g => g === group).length);
  const separation = colorDistance(centerA, centerB);
  if (counts[0] < 2 || counts[1] < 2 || separation < 45)
    return { suggested: 0, separation: round2(separation), confidence: null };
  const dispersion = usable.reduce((sum, track, i) => sum +
    colorDistance(track.color, groups[i] === 1 ? centerA : centerB), 0) / usable.length;
  const confidence = round3(clamp01(0.35 + separation / 220 - dispersion / 160));
  usable.forEach((track, i) => {
    track.colorSuggestion = { group: groups[i], confidence,
      source: "cor-camisola-sugestao" };
  });
  return { suggested: usable.length, separation: round2(separation), confidence };
}

// Anotacoes para desenhar sobre o video local num segundo dado: caixa,
// ponto dos pes, rotulo anonimo e confianca (forca do ponto x continuidade
// do trilho). Ponto estimado vai marcado; sem ponto perto, nao desenha.
export function trackingAnnotationsAt(run, second, intervalSeconds) {
  const t = num(second);
  if (t === null || !isObj(run)) return [];
  const tolerance = Math.max(0.05, (num(intervalSeconds) ??
    num(run.sampleIntervalSeconds) ?? 0.5) * 0.75);
  return (Array.isArray(run.tracks) ? run.tracks : []).flatMap(track => {
    const points = Array.isArray(track.points) ? track.points : [];
    let bestPoint = null, bestDelta = Infinity;
    points.forEach(point => {
      const delta = Math.abs((num(point.t) ?? Infinity) - t);
      if (delta < bestDelta) { bestDelta = delta; bestPoint = point; }
    });
    if (!bestPoint || bestDelta > tolerance) return [];
    const confidence = round3(clamp01((num(bestPoint.strength) ?? 0.5) *
      (num(track.continuity) ?? 0.5) * (bestPoint.estimated ? 0.6 : 1)));
    return [{ trackId: track.id, label: track.label || track.id,
      x: bestPoint.x, y: bestPoint.y,
      width: num(bestPoint.width) ?? 0.04, height: num(bestPoint.height) ?? 0.08,
      footX: num(bestPoint.footX) ?? bestPoint.x,
      footY: num(bestPoint.footY) ?? clamp01(bestPoint.y + 0.04),
      estimated: bestPoint.estimated === true,
      observed: bestPoint.estimated !== true,
      confidence,
      colorGroup: track.colorSuggestion ? track.colorSuggestion.group : null,
      manualIdentity: track.manualIdentity || null }];
  });
}

// Associa deteccoes anonimas entre frames. Trocas de identidade sao apenas
// SUSPEITAS: cruzamento/proximidade com custos quase iguais. Sem verdade
// manual nao se afirma que houve troca real.
export function trackDetections(rawFrames, options = {}) {
  const settings = HandballPostgameSync.normalizeTrackingPocSettings(options);
  settings.visibleCourtZones = settings.visibleCourtZones.filter(z =>
    HandballPostgameSync.TRACKING_COURT_ZONES.some(zone => zone.key === z));
  settings.visibleCourtZonesEnd = (settings.visibleCourtZonesEnd || []).filter(z =>
    HandballPostgameSync.TRACKING_COURT_ZONES.some(zone => zone.key === z));
  const interval = settings.sampleIntervalSeconds;
  const frames = (Array.isArray(rawFrames) ? rawFrames : [])
    .filter(isObj).map(frame => ({
      t: round2(Math.max(0, num(frame.t) ?? 0)),
      detections: (Array.isArray(frame.detections) ? frame.detections : [])
        .map(normalizeDetection).filter(Boolean)
        .slice(0, TRACKING_POC_LIMITS.maxDetectionsPerFrame),
      cameraMotion: num(frame.cameraMotion) === null
        ? null : clamp01(frame.cameraMotion),
      rejectedLargeComponents: Math.max(0,
        Math.round(num(frame.rejectedLargeComponents) || 0))
    })).sort((a, b) => a.t - b.t);
  const tracks = [];
  let nextId = 1, fragmentedTracks = 0;
  const maxGap = Math.max(1, interval * 4);
  const maxDistance = 0.20 + interval * 0.10;

  frames.forEach(frame => {
    const candidates = [];
    tracks.forEach(track => {
      if (frame.t - track.lastT > maxGap) return;
      const last = track.points[track.points.length - 1];
      const prev = track.points[track.points.length - 2];
      const dt = Math.max(interval, frame.t - track.lastT);
      const vx = prev ? (last.x - prev.x) / Math.max(interval, last.t - prev.t) : 0;
      const vy = prev ? (last.y - prev.y) / Math.max(interval, last.t - prev.t) : 0;
      const px = clamp01(last.x + vx * dt), py = clamp01(last.y + vy * dt);
      frame.detections.forEach((detection, detectionIndex) => {
        const distance = Math.hypot(detection.x - px, detection.y - py);
        const sizePenalty = Math.abs(Math.log(
          Math.max(0.001, detection.areaRatio) /
          Math.max(0.001, last.areaRatio || detection.areaRatio))) * 0.015;
        if (distance <= maxDistance)
          candidates.push({ track, detection, detectionIndex,
            cost: distance + sizePenalty, distance });
      });
    });
    // Ambiguidade antes de atribuir: dois candidatos quase empatados para o
    // mesmo trilho/deteccao contam como troca suspeita, nao como facto.
    const ambiguousTracks = new Set(), ambiguousDetections = new Set();
    const byTrack = new Map(), byDetection = new Map();
    candidates.forEach(candidate => {
      if (!byTrack.has(candidate.track.id)) byTrack.set(candidate.track.id, []);
      byTrack.get(candidate.track.id).push(candidate);
      if (!byDetection.has(candidate.detectionIndex))
        byDetection.set(candidate.detectionIndex, []);
      byDetection.get(candidate.detectionIndex).push(candidate);
    });
    byTrack.forEach(list => {
      list.sort((a, b) => a.cost - b.cost);
      if (list.length > 1 && list[1].cost - list[0].cost <= 0.035 &&
          list[0].distance <= 0.16) ambiguousTracks.add(list[0].track.id);
    });
    byDetection.forEach(list => {
      list.sort((a, b) => a.cost - b.cost);
      if (list.length > 1 && list[1].cost - list[0].cost <= 0.035 &&
          list[0].distance <= 0.16) {
        ambiguousDetections.add(list[0].detectionIndex);
        ambiguousTracks.add(list[0].track.id);
        ambiguousTracks.add(list[1].track.id);
      }
    });
    ambiguousTracks.forEach(id => {
      const track = tracks.find(item => item.id === id);
      if (track) track.suspectedSwaps++;
    });

    candidates.sort((a, b) => a.cost - b.cost);
    const usedTracks = new Set(), usedDetections = new Set();
    candidates.forEach(candidate => {
      if (usedTracks.has(candidate.track.id) ||
          usedDetections.has(candidate.detectionIndex)) return;
      usedTracks.add(candidate.track.id);
      usedDetections.add(candidate.detectionIndex);
      const track = candidate.track;
      if (frame.t - track.lastT > interval * 1.6) track.gaps++;
      track.points.push({ t: frame.t, ...candidate.detection });
      track.lastT = frame.t;
    });
    frame.detections.forEach((detection, detectionIndex) => {
      if (usedDetections.has(detectionIndex)) return;
      const nearEnded = tracks.some(track =>
        frame.t - track.lastT > maxGap && frame.t - track.lastT <= 5 &&
        Math.hypot(detection.x - track.points[track.points.length - 1].x,
          detection.y - track.points[track.points.length - 1].y) <= 0.22);
      if (nearEnded) fragmentedTracks++;
      const id = "anon-" + nextId++;
      tracks.push({
        id, label: "Anónimo " + (nextId - 1),
        points: [{ t: frame.t, ...detection }],
        lastT: frame.t, gaps: 0, suspectedSwaps: 0,
        manualIdentity: null, updatedAt: null
      });
    });
  });

  const duration = frames.length > 1
    ? frames[frames.length - 1].t - frames[0].t : settings.durationSeconds;
  const finished = tracks.map(track => {
    const first = track.points[0], last = track.points[track.points.length - 1];
    const expectedPoints = Math.max(1,
      Math.floor((last.t - first.t) / interval) + 1);
    // Falha curta (ate 2 amostras) fecha com pontos ESTIMADOS marcados;
    // nao contam como observados nem sobem continuidade. Falha maior fica
    // nao observada.
    const displayPoints = [];
    track.points.forEach((point, index) => {
      if (index > 0) {
        const prev = track.points[index - 1];
        const missing = Math.round((point.t - prev.t) / interval) - 1;
        if (missing >= 1 &&
            missing <= TRACKING_POC_LIMITS.maxInterpolatedGapSamples) {
          for (let k = 1; k <= missing; k++) {
            const ratio = k / (missing + 1);
            const x = round3(prev.x + (point.x - prev.x) * ratio);
            const y = round3(prev.y + (point.y - prev.y) * ratio);
            const width = round3((prev.width + point.width) / 2);
            const height = round3((prev.height + point.height) / 2);
            const footX = x, footY = round3(clamp01(y + height / 2));
            displayPoints.push({ t: round2(prev.t + interval * k), x, y,
              width, height, footX, footY, footSector: imageSector(footX, footY),
              sector: imageSector(x, y),
              strength: round3(Math.min(prev.strength, point.strength) * 0.6),
              color: null, observed: false, estimated: true });
          }
        }
      }
      displayPoints.push(point);
    });
    const colors = track.points.map(point => point.color).filter(Boolean);
    return {
      id: track.id, label: track.label,
      startSecond: first.t, endSecond: last.t,
      points: displayPoints.slice(0, 241).map(point => ({
        t: point.t, x: point.x, y: point.y,
        width: point.width, height: point.height,
        footX: point.footX, footY: point.footY, footSector: point.footSector,
        sector: point.sector, strength: point.strength,
        color: point.color || null,
        observed: point.estimated !== true, estimated: point.estimated === true
      })),
      pointCount: track.points.length,
      observedPointCount: track.points.length,
      estimatedPointCount: displayPoints.length - track.points.length,
      color: colors.length ? cleanColor({ r: median(colors.map(c => c.r)),
        g: median(colors.map(c => c.g)), b: median(colors.map(c => c.b)) }) : null,
      colorSuggestion: null,
      expectedPoints,
      continuity: round3(clamp01(track.points.length / expectedPoints)),
      gaps: track.gaps, suspectedSwaps: track.suspectedSwaps,
      meanStrength: round3(track.points.reduce((n, p) => n + p.strength, 0) /
        Math.max(1, track.points.length)),
      sectors: [...new Set(track.points.map(p => p.sector))].sort(),
      manualIdentity: null, manualReview: null, updatedAt: null
    };
  }).sort((a, b) => b.pointCount - a.pointCount ||
    a.startSecond - b.startSecond || a.id.localeCompare(b.id))
    .slice(0, TRACKING_POC_LIMITS.maxTracks);
  const colorGroups = suggestColorGroups(finished);
  const detections = frames.reduce((n, f) => n + f.detections.length, 0);
  const framesWithDetections = frames.filter(f => f.detections.length).length;
  const sectorsWithMotion = [...new Set(frames.flatMap(f =>
    f.detections.map(d => d.sector)))].sort();
  const suspectedIdentitySwaps = tracks.reduce((n, t) => n + t.suspectedSwaps, 0);
  const usableTracks = finished.filter(t =>
    t.pointCount >= TRACKING_POC_LIMITS.minTrackPoints &&
    (t.endSecond - t.startSecond) >= TRACKING_POC_LIMITS.minTrackSeconds &&
    t.continuity >= TRACKING_POC_LIMITS.minTrackContinuity);
  const observedCourtZones = [...new Set([
    ...settings.visibleCourtZones, ...settings.visibleCourtZonesEnd])].sort();
  const metrics = {
    durationSeconds: round2(duration),
    declaredDurationSeconds: settings.durationSeconds,
    totalTracksBeforeCap: tracks.length,
    tracksTruncated: Math.max(0, tracks.length - finished.length),
    frames: frames.length,
    framesWithDetections,
    detections,
    tracks: finished.length,
    detectionCoverage: frames.length
      ? round3(framesWithDetections / frames.length) : null,
    meanDetectionsPerFrame: frames.length
      ? round2(detections / frames.length) : null,
    meanTrackSeconds: finished.length ? round2(finished.reduce((n, t) =>
      n + (t.endSecond - t.startSecond), 0) / finished.length) : null,
    meanContinuity: finished.length ? round3(finished.reduce((n, t) =>
      n + t.continuity, 0) / finished.length) : null,
    fragmentedTracks,
    fragmentationPerMinute: duration > 0
      ? round2(fragmentedTracks * 60 / duration) : null,
    suspectedIdentitySwaps,
    // Sem extrapolar trocas de segundos para 10 minutos.
    suspectedSwapsPer10Minutes: null,
    usableTracks: usableTracks.length,
    shortTracks: finished.length - usableTracks.length,
    onePointTracks: finished.filter(t => t.pointCount <= 1).length,
    meanContinuityUsable: usableTracks.length ? round3(usableTracks.reduce(
      (n, t) => n + t.continuity, 0) / usableTracks.length) : null,
    manuallyReviewedTracks: 0, manualCorrectTracks: 0,
    manualFalseTracks: 0, manualFragmentedTracks: 0,
    manualExpectedTracks: 0, manualTruePositives: 0,
    manualPrecision: null, manualRecall: null, manualF1: null,
    duplicateManualIdentities: 0,
    cameraMotionMean: (() => {
      const values = frames.map(f => f.cameraMotion).filter(v => v !== null);
      return values.length
        ? round3(values.reduce((n, v) => n + v, 0) / values.length) : null;
    })(),
    observedCourtZoneCoverage: round3(
      observedCourtZones.length / HandballPostgameSync.TRACKING_COURT_ZONES.length),
    imageSectorMotionCoverage: round3(sectorsWithMotion.length / allImageSectors().length),
    manuallyIdentifiedTracks: 0,
    observedPoints: finished.reduce((n, t) => n + t.observedPointCount, 0),
    estimatedPoints: finished.reduce((n, t) => n + t.estimatedPointCount, 0),
    colorSuggestedTracks: colorGroups.suggested,
    colorGroupSeparation: colorGroups.separation,
    colorGroupConfidence: colorGroups.confidence
  };
  const warnings = [];
  if (metrics.cameraMotionMean !== null && metrics.cameraMotionMean >= 0.35)
    warnings.push("Movimento global da câmara alto neste troço: pan/zoom a " +
      "seguir a bola pode fundir ou partir trilhos.");
  if (frames.some(f => f.rejectedLargeComponents > 0))
    warnings.push("Componentes de movimento enormes foram rejeitados: " +
      "provável movimento da câmara ou mudança de enquadramento.");
  if (!observedCourtZones.length)
    warnings.push("Z1–Z8 não observadas: sem zonas do campo declaradas, " +
      "não há leitura posicional do campo.");
  const zoneDeclarationUncertain = (metrics.cameraMotionMean ?? 0) >= 0.20 &&
    (!settings.visibleCourtZonesEnd.length ||
      settings.visibleCourtZones.join(",") !== settings.visibleCourtZonesEnd.join(","));
  if (zoneDeclarationUncertain)
    warnings.push("Pan/zoom detectado e zonas declaradas não batem início/fim: " +
      "zonas do campo incertas neste troço, não leitura posicional fiável.");
  if (metrics.estimatedPoints)
    warnings.push(metrics.estimatedPoints + " ponto(s) estimado(s) por " +
      "interpolação curta (máx. " +
      TRACKING_POC_LIMITS.maxInterpolatedGapSamples +
      " amostras): marcados estimados, não contam como observados. " +
      "Falhas maiores ficam não observadas.");
  if (colorGroups.suggested)
    warnings.push("Grupo por cor da camisola é só sugestão corrigível " +
      "(grupos 1/2, confiança " +
      Math.round((colorGroups.confidence || 0) * 100) +
      "%): não diz qual é a tua equipa nem identifica atletas.");
  if (usableTracks.length < TRACKING_POC_LIMITS.minUsableTracks)
    warnings.push("Só " + usableTracks.length + " trilho(s) utilizável(is) " +
      "(mínimo " + TRACKING_POC_LIMITS.minUsableTracks + " com " +
      TRACKING_POC_LIMITS.minTrackPoints + "+ pontos e " +
      TRACKING_POC_LIMITS.minTrackSeconds + "s+): sem veredicto.");
  if (metrics.tracksTruncated)
    warnings.push(metrics.tracksTruncated + " trilho(s) fora do top-" +
      TRACKING_POC_LIMITS.maxTracks + "; trocas suspeitas contam todos os trilhos.");
  const verdict = trackingVerdict(metrics, { ...settings, durationSeconds: duration });
  return {
    algorithmVersion: TRACKING_ALGORITHM_VERSION,
    tracks: finished, metrics, groundTruth: null,
    visibleCourtZones: settings.visibleCourtZones,
    visibleCourtZonesEnd: settings.visibleCourtZonesEnd,
    observedCourtZones,
    alwaysObservedCourtZones: settings.visibleCourtZonesEnd.length
      ? settings.visibleCourtZones.filter(key =>
          settings.visibleCourtZonesEnd.includes(key)) : [],
    zoneDeclarationUncertain,
    unobservedCourtZones: HandballPostgameSync.TRACKING_COURT_ZONES
      .map(z => z.key).filter(key => !observedCourtZones.includes(key)),
    imageSectorsWithMotion: sectorsWithMotion,
    imageSectorsWithoutMotion: allImageSectors()
      .filter(sector => !sectorsWithMotion.includes(sector)),
    warnings, verdict
  };
}

export function trackingVerdict(metrics, settings = {}) {
  const m = metrics || {};
  const duration = num(settings.durationSeconds) ??
    num(m.durationSeconds) ?? null;
  if (!m.frames || m.frames < TRACKING_POC_LIMITS.minFrames ||
      (duration !== null && duration < TRACKING_POC_LIMITS.minDurationSeconds) ||
      (m.usableTracks ?? 0) < TRACKING_POC_LIMITS.minUsableTracks)
    return "Sem veredicto: amostra insuficiente (" + (m.frames || 0) +
      " frames, " + (m.usableTracks || 0) + " trilho(s) utilizável(is); " +
      "mínimo " + TRACKING_POC_LIMITS.minFrames + " frames, " +
      TRACKING_POC_LIMITS.minDurationSeconds + "s e " +
      TRACKING_POC_LIMITS.minUsableTracks + " trilhos com " +
      TRACKING_POC_LIMITS.minTrackPoints + "+ pontos). Trilhos de 1 ponto " +
      "não contam. Não há base para tracking nem para posições.";
  if ((m.detectionCoverage ?? 0) < 0.5 ||
      (m.meanContinuityUsable ?? m.meanContinuity ?? 0) < 0.45)
    return "Frágil neste troço: cobertura/continuidade dos trilhos " +
      "utilizáveis baixas. Com câmara a seguir a bola, isto não sustenta " +
      "posições completas nem identidade.";
  if ((m.cameraMotionMean ?? 0) >= 0.45 || m.suspectedIdentitySwaps >= 6)
    return "Frágil neste troço: movimento da câmara e/ou trocas suspeitas " +
      "demasiado altos para confiar nos trilhos sem revisão manual pesada.";
  const reviewed = m.manuallyReviewedTracks || 0;
  const expected = m.manualExpectedTracks || 0;
  const reviewCoverage = m.usableTracks ? reviewed / m.usableTracks : 0;
  if (reviewed < TRACKING_POC_LIMITS.minReviewedTracks ||
      expected < TRACKING_POC_LIMITS.minExpectedTracks ||
      reviewCoverage < TRACKING_POC_LIMITS.minReviewCoverage ||
      m.manualPrecision === null || m.manualPrecision === undefined ||
      m.manualRecall === null || m.manualRecall === undefined)
    return "Sem veredicto de precisão: falta verdade manual suficiente " +
      "(" + reviewed + " trilho(s) revisto(s), " + expected +
      " esperado(s); mínimo " + TRACKING_POC_LIMITS.minReviewedTracks +
      " revistos, " + TRACKING_POC_LIMITS.minExpectedTracks +
      " esperados e metade dos utilizáveis). Métricas automáticas sozinhas " +
      "não provam precisão nem recall.";
  if (m.manualPrecision < 0.7 || m.manualRecall < 0.5)
    return "Frágil medido manualmente neste troço: precisão " +
      Math.round(m.manualPrecision * 100) + "% e recall " +
      Math.round(m.manualRecall * 100) + "% (n=" + reviewed +
      " revistos, " + expected + " esperados). Não sustenta posições " +
      "completas nem identidade automática.";
  return "Promissor só como investigação anónima parcial neste troço: " +
    "precisão manual " + Math.round(m.manualPrecision * 100) +
    "% e recall " + Math.round(m.manualRecall * 100) + "% (n=" + reviewed +
    " revistos, " + expected + " esperados), trilhos utilizáveis " +
    m.usableTracks + ". Continua sem identidade automática e sem " +
    "posições completas do campo.";
}

// Avalia uma execucao guardada com a verdade manual actual; o veredicto
// guardado antigo nunca manda sobre revisao/esperados posteriores.
export function evaluateTrackingRun(rawRun) {
  const run = HandballPostgameSync.normalizeTrackingPocRun(rawRun);
  if (!run) return null;
  const truth = HandballPostgameSync.trackingManualTruth(
    run.tracks, run.groundTruth);
  const verdict = trackingVerdict(run.metrics || {},
    { durationSeconds: run.durationSeconds });
  return { run, truth, verdict,
    duplicateIdentities: truth.duplicateIdentities,
    duplicateTracks: truth.duplicateTracks };
}

// Identidade e SEMPRE manual e posterior aos trilhos automaticos. Limpar a
// identidade devolve o trilho a anonimo; nunca ha reconhecimento automatico.
export function assignManualIdentity(run, trackId, identity, options = {}) {
  const next = clone(run || {});
  const tracks = Array.isArray(next.tracks) ? next.tracks : [];
  const track = tracks.find(item => item && item.id === trackId);
  if (!track) return { ok: false, run: next, error: "Trilho não encontrado." };
  const now = options.now || new Date().toISOString();
  if (!identity) {
    track.manualIdentity = null;
  } else {
    const team = ["MinhaEquipa", "Adversário"].includes(identity.team)
      ? identity.team : "";
    const numero = num(identity.numero);
    const nome = String(identity.nome || "").slice(0, 80);
    // CIPA nunca e guardado nem sincronizado no tracking (prioridade 9).
    if (!team && numero === null && !nome)
      return { ok: false, run: next,
        error: "Escolhe equipa ou atleta para identificar manualmente." };
    track.manualIdentity = {
      team, numero: numero === null ? null : Math.round(numero), nome,
      source: "manual", updatedAt: now
    };
  }
  track.updatedAt = now;
  next.updatedAt = now;
  const normalized = HandballPostgameSync.normalizeTrackingPocRun(next);
  const truth = HandballPostgameSync.trackingManualTruth(
    normalized.tracks, normalized.groundTruth);
  const identityKey = item => item && item.nome
    ? [item.team || "", item.numero ?? "",
       String(item.nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
         .toLowerCase().trim()].join("|") : "";
  const thisKey = identityKey(normalized.tracks.find(
    item => item.id === trackId)?.manualIdentity);
  const duplicateTrackIds = thisKey ? normalized.tracks
    .filter(item => item.id !== trackId &&
      identityKey(item.manualIdentity) === thisKey).map(item => item.id) : [];
  return { ok: true, run: normalized, truth, duplicateTrackIds,
    warning: duplicateTrackIds.length
      ? "Aviso: esta atleta já está identificada noutro(s) trilho(s) (" +
        duplicateTrackIds.join(", ") + "). Pode ser fragmentação do mesmo " +
        "trilho; não conta duas vezes para precisão/recall."
      : "" };
}

// Revisao manual por trilho: correcto / falso / fragmentado. E a verdade
// manual que alimenta precisao/recall; sem ela nao ha veredicto.
export function reviewManualTrack(run, trackId, status, options = {}) {
  const next = clone(run || {});
  const tracks = Array.isArray(next.tracks) ? next.tracks : [];
  const track = tracks.find(item => item && item.id === trackId);
  if (!track) return { ok: false, run: next, error: "Trilho não encontrado." };
  if (!HandballPostgameSync.TRACKING_MANUAL_REVIEW_STATUSES.includes(status))
    return { ok: false, run: next, error: "Estado de revisão inválido." };
  const now = options.now || new Date().toISOString();
  track.manualReview = status === "por-rever" ? null
    : { status, source: "manual", updatedAt: now };
  track.updatedAt = now;
  next.updatedAt = now;
  const normalized = HandballPostgameSync.normalizeTrackingPocRun(next);
  return { ok: true, run: normalized,
    truth: HandballPostgameSync.trackingManualTruth(
      normalized.tracks, normalized.groundTruth) };
}

export function setManualGroundTruth(run, expectedTracks, options = {}) {
  const next = clone(run || {});
  const expected = num(expectedTracks);
  if (expected === null || expected <= 0)
    return { ok: false, run: next,
      error: "Indica quantos trilhos reais de atletas deviam aparecer." };
  const now = options.now || new Date().toISOString();
  next.groundTruth = { expectedTracks: Math.round(expected),
    source: "manual", updatedAt: now };
  next.updatedAt = now;
  const normalized = HandballPostgameSync.normalizeTrackingPocRun(next);
  return { ok: true, run: normalized,
    truth: HandballPostgameSync.trackingManualTruth(
      normalized.tracks, normalized.groundTruth) };
}

export function trackingPocSummary(metadata) {
  const poc = HandballPostgameSync.normalizeTrackingPoc(metadata);
  const lastRun = poc.runs[poc.runs.length - 1] || null;
  return {
    settings: poc.settings, runs: poc.runs.length, lastRun,
    tracks: lastRun ? lastRun.tracks.length : 0,
    identified: lastRun
      ? lastRun.tracks.filter(track => track.manualIdentity).length : 0,
    metrics: lastRun ? lastRun.metrics : null,
    truth: lastRun ? HandballPostgameSync.trackingManualTruth(
      lastRun.tracks, lastRun.groundTruth) : null,
    verdict: lastRun ? evaluateTrackingRun(lastRun).verdict : ""
  };
}

export const HandballTrackingPoc = Object.freeze({
  TRACKING_POC_LIMITS, TRACKING_ALGORITHM_VERSION,
  imageSector, allImageSectors, trackingSourceFingerprint, trackingCacheKey,
  suggestColorGroups, trackingAnnotationsAt,
  buildTrackingPlan, detectMotionBlobs, trackDetections,
  trackingVerdict, evaluateTrackingRun, assignManualIdentity,
  reviewManualTrack, setManualGroundTruth, trackingPocSummary
});
