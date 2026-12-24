// @ts-check
// Arquitectura etapa 6 + bloco E: adaptadores de fornecedor.
// Fora daqui usam-se portas neutras (cloud/official/hostedVideo/ai);
// nomes, globais, MIME, hosts, modelos e protocolo do fornecedor so
// existem neste ficheiro. Texto visivel e chaves guardadas nao mudam.
/**
 * @typedef {{provider:string,videoId:string,playlistId:string,url:string}} HostedVideoRef
 * @typedef {{ok:boolean,errors:string[],counts:Object<string,number>,season:string}} OfficialCollectionReport
 */
// Drive, FAP, YouTube e Nvidia vivem atras desta fronteira: endpoints,
// hosts, scripts externos, formatos de URL e transporte conhecem-se aqui.
// O resto da app pede operacoes (ficheiro, video, imagem oficial, teste)
// sem construir URLs do fornecedor nem espalhar constantes de protocolo.
// Sem DOM/storage: transporte e token entram por injecao, testavel isolado.

const enc = value => encodeURIComponent(String(value ?? ""));
const hostOf = raw => {
  try { return new URL(String(raw || "").trim()).hostname.toLowerCase(); }
  catch (e) { return ""; }
};
const httpsUrl = raw => {
  try {
    const u = new URL(String(raw || "").trim());
    return u.protocol === "https:" ? u.href : "";
  } catch (e) { return ""; }
};

// --- Drive (Google) -------------------------------------------------------
const DRIVE_FILES = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
export const CloudFilesAdapter = Object.freeze({
  provider: "drive",
  scope: "https://www.googleapis.com/auth/drive.file",
  identityScript: "https://accounts.google.com/gsi/client",
  pickerScript: "https://apis.google.com/js/api.js",
  isIdentityScript: src => String(src || "").includes("accounts.google.com/gsi"),
  isPickerScript: src => String(src || "").includes("apis.google.com/js/api.js"),
  isVideoHost: raw => {
    const host = hostOf(raw);
    return host === "drive.google.com" || host.endsWith(".drive.google.com") ||
      host === "docs.google.com" || host.endsWith(".docs.google.com");
  },
  fileUrl: (id, query = "") => DRIVE_FILES + "/" + enc(id) + query,
  mediaUrl: id => DRIVE_FILES + "/" + enc(id) + "?alt=media",
  listUrl: query => DRIVE_FILES + "?q=" + enc(query),
  listFieldsUrl: (query, fields, pageSize) =>
    DRIVE_FILES + "?q=" + enc(query) + "&fields=" + enc(fields) +
    (pageSize ? "&pageSize=" + enc(pageSize) : ""),
  spacesListUrl: (query, fields, pageSize) => DRIVE_FILES + "?q=" + enc(query) +
    "&spaces=drive&fields=" + enc(fields) + "&pageSize=" + enc(pageSize || 20),
  createUrl: fields => DRIVE_FILES + "?fields=" + enc(fields),
  uploadUrl: (existingId, fields) => DRIVE_UPLOAD +
    (existingId ? "/" + enc(existingId) : "") +
    "?uploadType=multipart&fields=" + enc(fields),
  folderMimeType: "application/vnd.google-apps.folder",
  clientIdPattern: /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i,
  clientIdSuffix: ".apps.googleusercontent.com",
  isClientId: value => CloudFilesAdapter.clientIdPattern.test(String(value || "")),
  isIdentityReady: env => !!(env && env.google && env.google.accounts && env.google.accounts.oauth2),
  isPickerLoaderReady: env => !!(env && env.gapi && typeof env.gapi.load === "function"),
  isPickerReady: env => !!(env && env.google && env.google.picker && env.google.picker.PickerBuilder),
  createTokenClient: (env, options) => env.google.accounts.oauth2.initTokenClient(options),
  loadPicker: (env, options) => env.gapi.load("picker", options),
  pickerAction: (env, action) => env.google.picker.Action[action],
  createFolderView: env => new env.google.picker.DocsView(env.google.picker.ViewId.DOCS)
    .setIncludeFolders(true).setSelectFolderEnabled(true)
    .setMimeTypes(CloudFilesAdapter.folderMimeType),
  createPickerBuilder: env => new env.google.picker.PickerBuilder(),
  folderQuery: name => "name = '" + String(name || "").replace(/'/g, "\\'") +
    "' and mimeType = '" + CloudFilesAdapter.folderMimeType + "' and trashed = false",
  // Transporte injectavel: quem chama fornece token/refresh; o adaptador
  // so sabe falar HTTP com o fornecedor e devolver a resposta crua.
  request: async (/** @type {{url?:string,token?:string,fetchImpl?:Function,headers?:Object<string,string>}} */ { url, token, fetchImpl, ...options } = {}) => {
    const doFetch = fetchImpl || globalThis.fetch;
    if (typeof doFetch !== "function") throw new Error("Transporte Drive indisponivel");
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    return doFetch(url, { ...options, headers });
  }
});

// --- FAP (federacao) ------------------------------------------------------
// A recolha oficial corre fora da app; aqui fica so a fronteira de leitura:
// que hosts sao oficiais e que imagens podem entrar no ecra.
export const OfficialDataAdapter = Object.freeze({
  provider: "fap",
  isOfficialHost: raw => {
    const host = hostOf(raw);
    return host === "fpa.pt" || host.endsWith(".fpa.pt");
  },
  safeImageUrl: raw => {
    const url = httpsUrl(raw);
    return url && OfficialDataAdapter.isOfficialHost(url) ? url : "";
  },
  // Chave interna do bloco recolhido por escalao; outro escalao nao herda.
  escalaoKey: escalao => {
    const k = String(escalao || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/\s+/g, "");
    return k === "seniorfeminino" ? "senior" : k === "sub18feminino" ? "sub18" : null;
  },
  // Contrato de entrada da recolha externa: a app nao recolhe nem
  // inventa; recebe um bloco, valida a forma e le contagens/epoca.
  isComplete: collection => !collection || !!collection.escaloes,
  isRefPlaceholder: collection => !!(collection && collection.ref && !collection.escaloes),
  calendarCount: collection => collection && collection.escaloes
    ? Object.values(collection.escaloes).reduce((n, e) => n + ((e && e.calendario) || []).length, 0) : 0,
  score: collection => {
    if (!collection || !collection.escaloes) return -1;
    let n = 0;
    Object.values(collection.escaloes).forEach(e => { if (!e) return;
      n += (e.equipas || []).length * 10 + (e.jogos || []).length * 3 +
        (e.calendario || []).length * 4 +
        (e.calendario || []).filter(j => j && j.golosCasa == null).length * 2 +
        (e.classificacao || []).length * 5 +
        (e.equipas || []).reduce((m, t) => m + ((t && t.plantel) || []).length, 0); });
    return n;
  },
  collectionSeason: (collection, esc) => {
    const explicit = (esc && (esc.epoca || esc.season)) ||
      (collection && (collection.epoca || collection.season));
    if (explicit) return String(explicit);
    const parseDate = v => { const text = String(v || "").trim(); if (!text) return "";
      let m = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) return m[1] + "-" + m[2] + "-" + m[3];
      m = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
      return m ? m[3] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0") : ""; };
    const dates = [collection && collection.actualizadoEm, collection && collection.actualizado,
      collection && collection.dataRecolha, esc && esc.actualizado,
      ...(((esc && esc.jogos) || []).map(j => j && j.data)),
      ...(((esc && esc.calendario) || []).map(j => j && j.data))]
      .map(parseDate).filter(Boolean).sort();
    if (!dates.length) return "";
    const d = new Date(dates[dates.length - 1] + "T12:00:00");
    const y = d.getFullYear(), start = d.getMonth() >= 6 ? y : y - 1;
    return start + "-" + String(start + 1).slice(2);
  },
  validateCollection: collection => {
    const errors = [], counts = {escaloes:0, equipas:0, atletas:0, jogos:0, calendario:0, classificacao:0};
    if (!collection || typeof collection !== "object" || Array.isArray(collection))
      errors.push("coleccao oficial: nao e objecto");
    else if (OfficialDataAdapter.isRefPlaceholder(collection)) { /* referencia valida, bloco separado */ }
    else if (!collection.escaloes || typeof collection.escaloes !== "object")
      errors.push("coleccao oficial: escaloes em falta");
    else Object.entries(collection.escaloes).forEach(([key, esc]) => {
      counts.escaloes++;
      if (!["senior", "sub18"].includes(key)) errors.push("coleccao oficial: escalao desconhecido " + key);
      if (!esc || typeof esc !== "object") { errors.push("coleccao oficial: escalao invalido " + key); return; }
      ["equipas", "jogos", "calendario", "classificacao"].forEach(field => {
        if (esc[field] !== undefined && !Array.isArray(esc[field]))
          errors.push("coleccao oficial: " + key + "." + field + " nao e lista");
        else counts[field] += (esc[field] || []).length;
      });
      counts.atletas += (esc.equipas || []).reduce((n, t) => n + ((t && t.plantel) || []).length, 0);
    });
    return {ok: errors.length === 0, errors, counts,
      season: OfficialDataAdapter.collectionSeason(collection, null)};
  }
});

// --- YouTube --------------------------------------------------------------
export const HostedVideoAdapter = Object.freeze({
  provider: "youtube",
  playerOrigin: "https://www.youtube-nocookie.com",
  placeholder: "https://www.youtube.com/watch?v=…",
  isHost: raw => {
    const host = hostOf(raw);
    return host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com");
  },
  parse: raw => {
    let u;
    try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (!["http:", "https:"].includes(u.protocol)) return null;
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
    videoId = String(videoId || "").trim();
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) return null;
    const playlistRaw = u.searchParams.get("list") || "";
    const playlistId = /^[A-Za-z0-9_-]{6,80}$/.test(playlistRaw) ? playlistRaw : "";
    const canonical = new URL("https://www.youtube.com/watch");
    canonical.searchParams.set("v", videoId);
    if (playlistId) canonical.searchParams.set("list", playlistId);
    return { provider: "youtube", videoId,
      playlistId,
      url: canonical.toString() };
  },
  watchUrl: (videoId, seconds) => {
    const id = String(videoId || "").trim();
    if (!id) return "";
    const t = Math.max(0, Math.round(Number(seconds) || 0));
    return "https://www.youtube.com/watch?v=" + enc(id) + "&t=" + t + "s";
  },
  timestampUrl: (value, seconds) => {
    const parsed = HostedVideoAdapter.parse(value);
    if (!parsed) return "";
    const u = new URL(parsed.url);
    u.searchParams.set("t", String(Math.max(0, Math.round(Number(seconds) || 0))));
    return u.toString();
  },
  isPlayerOrigin: origin => /^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(String(origin || "")),
  playerCommand: (func, args) => JSON.stringify({event:"command", func, args:args || []}),
  playerListening: id => JSON.stringify({event:"listening", id}),
  embedUrl: (videoId, startSeconds, options = {}) => {
    const id = String(videoId || "").trim();
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return "";
    const o = /** @type {{autoplay?:boolean,origin?:string}} */ (options && typeof options === "object" ? options : {});
    const u = new URL("https://www.youtube-nocookie.com/embed/" + id);
    u.searchParams.set("enablejsapi", "1");
    u.searchParams.set("playsinline", "1");
    u.searchParams.set("rel", "0");
    u.searchParams.set("start", String(Math.max(0, Math.round(Number(startSeconds) || 0))));
    if (o.autoplay) u.searchParams.set("autoplay", "1");
    if (o.origin && /^https?:\/\/[^/]+$/.test(String(o.origin)))
      u.searchParams.set("origin", String(o.origin));
    return u.toString();
  }
});

// --- Nvidia (ajudante local Mac) -------------------------------------------
// A chave nunca vive na app: o adaptador conhece apenas o ajudante local,
// a ponte Safari e o modelo por defeito do POC opcional.
const NVIDIA_HELPER_BASE = "http://127.0.0.1:8765";
export const AiHelperAdapter = Object.freeze({
  provider: "nvidia",
  helperBase: NVIDIA_HELPER_BASE,
  bridgeOrigins: Object.freeze([NVIDIA_HELPER_BASE, "http://localhost:8765"]),
  bridgeUrl: NVIDIA_HELPER_BASE + "/",
  bridgeTestUrl: NVIDIA_HELPER_BASE + "/#test=1",
  healthEndpoint: NVIDIA_HELPER_BASE + "/health",
  chatEndpoint: NVIDIA_HELPER_BASE + "/chat",
  testEndpoint: NVIDIA_HELPER_BASE + "/test",
  defaultModel: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  isBridgeOrigin: origin => AiHelperAdapter.bridgeOrigins.includes(String(origin || "")),
  bridgeOrigin: (env = {}) => {
    const origin = env.origin ??
      (typeof location !== "undefined" ? location.origin : "");
    return AiHelperAdapter.isBridgeOrigin(origin) ? origin : "";
  },
  helperUrl: path => NVIDIA_HELPER_BASE + String(path || ""),
  isDeprecatedModel: model => String(model || "").includes("llama-3.2-11b"),
  credentialKeyPattern: /nvapi|nvidia.*key/i,
  credentialValuePattern: /nvapi[^"\s]*/i
});

export const HandballAdapters = Object.freeze({
  cloud: CloudFilesAdapter, official: OfficialDataAdapter,
  hostedVideo: HostedVideoAdapter, ai: AiHelperAdapter
});
export const api = HandballAdapters;
