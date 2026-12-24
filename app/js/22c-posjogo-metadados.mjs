// handball_muse dominio pos-jogo: 22c-posjogo-metadados.mjs (bloco C, extraido de 22-posjogo-sync.mjs sem mudar comportamento).
// Metadados por jogo, fusao por campo, tombstones, scrub e resumo.
import { POSTGAME_SCHEMA_VERSION, VIDEO_MARGIN_CATEGORIES, clampMargin, cleanSecond, cleanText, cleanToken, clone, eventPartAndSecond, isObj, iso, normalizeCalibrationPoints, normalizeClip, normalizeClipSelections, normalizeDeletedCalibrationPoints, normalizeExportRecords, normalizeFieldVersions, normalizeLocalMp4Reference, normalizeVideoMargins, numOrNull, parseYouTubeUrl, privacyConfirmationKey, sanitizePostgameVideoUrl, sanitizeUnknown, videoMarginForEvent, mergeUnknown, withUnknown } from "./22a-posjogo-base.mjs?v=v8.101.0";
import { mergeLocalAnalysis, mergeNvidiaPoc, mergeTrackingPoc, normalizeLocalAnalysis, normalizeNvidiaPoc, normalizeTrackingPoc } from "./22b-posjogo-analise.mjs?v=v8.101.0";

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
