// handball_muse modulo 29-poc-nvidia.mjs - etapa 9 pos-jogo.
// POC OPCIONAL Nvidia: frames seleccionados do MP4 local do Mac sao
// enviados a API Nvidia APENAS com consentimento explicito por execucao.
// A chave vive so no Mac (mascarada, nunca sincroniza, nunca entra em
// payloads Drive/exports). Sem chave, sem consentimento ou com erro da
// API, o nucleo local (etapas 3-8) continua a funcionar. As respostas
// sao SUGESTOES: aplicar e sempre explicito, como na analise local.
// Comparacao obrigatoria contra o metodo local: precisao (cortes
// confirmados), tempo, custo (pedidos/tokens; EUR so com preco definido
// pelo utilizador) e privacidade (frames que saem do Mac).
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.101.0";
import { HandballLocalAnalysis } from "./28-analise-local-mp4.mjs?v=v8.101.0";
import { NvidiaAdapter } from "./00e-adaptadores.mjs?v=v8.101.0";

// A Nvidia nao devolve cabecalhos CORS para a origem da app. Alem disso,
// o Safari bloqueia como mixed content uma pagina HTTPS a chamar
// http://127.0.0.1, mesmo com o ajudante activo e CSP a permitir. A via
// Safari e a ponte local: o ajudante serve a ponte local, mostra
// esta app HTTPS num iframe e reencaminha /health, /test e /chat por
// postMessage validado. Chrome/Firefox podem usar o pedido directo com
// codigo. Em ambos os casos a chave vive so na memoria do ajudante.
export const NVIDIA_LOCAL_BASE = NvidiaAdapter.helperBase;
export const NVIDIA_BRIDGE_URL = NvidiaAdapter.bridgeUrl;
export const NVIDIA_BRIDGE_TEST_URL = NvidiaAdapter.bridgeTestUrl;
export const NVIDIA_HEALTH_ENDPOINT = NvidiaAdapter.healthEndpoint;
export const NVIDIA_ENDPOINT = NvidiaAdapter.chatEndpoint;
export const NVIDIA_TEST_ENDPOINT = NvidiaAdapter.testEndpoint;
export const NVIDIA_MODELS_ENDPOINT = NVIDIA_TEST_ENDPOINT;
export const NVIDIA_BRIDGE_ORIGINS = NvidiaAdapter.bridgeOrigins;
export const NVIDIA_DEFAULT_MODEL = NvidiaAdapter.defaultModel;
export const NVIDIA_MIN_COMPARABLE_CONFIRMED = 5;
export const NVIDIA_LIMITS = Object.freeze({
  maxClips: 12,            // cortes por execucao POC
  defaultClips: 6,
  framesPerClip: 4,        // antes do inicio, inicio, evento, fim
  maxFrames: 48,
  frameWidth: 640,
  frameQuality: 0.72,
  maxFrameBytes: 350 * 1024,
  maxTotalBytes: 8 * 1024 * 1024,
  timeoutMs: 60000,
  maxTokensPerClip: 500,
  searchRadiusSeconds: 15
});

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const num = v => (v === null || v === undefined || v === "" ||
  !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = v => Math.max(0, Math.min(1, Number(v) || 0));
const round1 = v => Math.round(v * 10) / 10;
const round3 = v => Math.round(v * 1000) / 1000;

// Plano POC: mesmos cortes activos da analise local, limitados. Frames
// em segundos absolutos do video; nenhum nome de atleta/equipa entra no
// pedido, so tipo de lance e tempos.
export function buildNvidiaPlan(clips, options = {}) {
  const settings = HandballPostgameSync.normalizeNvidiaPocSettings(options);
  const warnings = [];
  const active = HandballLocalAnalysis.analysisClips(clips, "ativos");
  // Prioridade 8: o plano reserva lugares para confirmados cuja janela
  // NAO veio de sugestao automatica aplicada (referencia independente),
  // senao a comparacao com o local nasce sem amostra. Confirmados de
  // proveniencia automatica nao contam para o minimo.
  const independentConfirmed = active.filter(clip => {
    if (clip.status !== "confirmado") return false;
    const provenance = clip.correctionProvenance || {};
    return provenance.inicio !== "analise-local" &&
      provenance.inicio !== "nvidia" &&
      provenance.fim !== "analise-local" && provenance.fim !== "nvidia";
  });
  const proposed = active.filter(clip => clip.status === "proposto");
  const measurementSlots = Math.min(settings.maxClips,
    Math.max(NVIDIA_MIN_COMPARABLE_CONFIRMED,
      Math.ceil(settings.maxClips / 2)));
  const chosen = [];
  const choose = list => list.forEach(clip => {
    if (chosen.length < settings.maxClips &&
        !chosen.some(item => item.id === clip.id)) chosen.push(clip);
  });
  choose(independentConfirmed.slice(0, measurementSlots));
  choose(proposed);
  choose(independentConfirmed);
  choose(active);
  const selected = chosen.sort((a, b) =>
    a.startSeconds - b.startSeconds || a.id.localeCompare(b.id));
  const selectedConfirmed = selected.filter(clip =>
    independentConfirmed.some(item => item.id === clip.id)).length;
  if (active.length > selected.length)
    warnings.push("POC limitado a " + selected.length + " de " +
      active.length + " cortes activos: aumenta o limite ou confirma " +
      "mais cortes para medir melhor.");
  if (selectedConfirmed < NVIDIA_MIN_COMPARABLE_CONFIRMED)
    warnings.push("Só " + selectedConfirmed + " confirmado(s) " +
      "independente(s) neste plano; a comparação Nvidia/local exige " +
      "pelo menos " + NVIDIA_MIN_COMPARABLE_CONFIRMED +
      " no mesmo conjunto e não dará veredicto de ganho/perda abaixo disso.");
  if (!selected.length)
    warnings.push("Sem cortes activos para o POC. Gera cortes primeiro " +
      "(etapa 4); o núcleo local não precisa da Nvidia.");
  const radius = NVIDIA_LIMITS.searchRadiusSeconds;
  const items = selected.map(clip => {
    const start = Math.round(clip.startSeconds);
    const end = Math.round(clip.endSeconds);
    const event = Math.round(num(clip.videoEventSecond) ??
      (start + end) / 2);
    const times = [...new Set([
      Math.max(0, start - Math.min(6, radius)),
      start, event, end
    ])].sort((a, b) => a - b).slice(0, NVIDIA_LIMITS.framesPerClip);
    return {
      clipId: clip.id, status: clip.status,
      type: String(clip.type || clip.category || "lance").slice(0, 60),
      startSeconds: start, endSeconds: end, eventSeconds: event,
      frameTimes: times,
      minStartSeconds: Math.max(0, start - radius),
      maxEndSeconds: end + radius
    };
  });
  return {
    settings, items, warnings,
    confirmedIndependent: selectedConfirmed,
    proposed: selected.filter(clip => clip.status === "proposto").length,
    minimumConfirmed: NVIDIA_MIN_COMPARABLE_CONFIRMED,
    estimatedFrames: items.reduce((n, i) => n + i.frameTimes.length, 0),
    estimatedRequests: items.length
  };
}

// Pedido OpenAI-compativel da Nvidia NIM. Frames como data URI JPEG;
// texto sem nomes, sem CIPA, sem dados pessoais.
export function buildNvidiaRequest(item, frames, options = {}) {
  const model = String(options.model || NVIDIA_DEFAULT_MODEL).trim() ||
    NVIDIA_DEFAULT_MODEL;
  const frameList = (frames || []).filter(f => f && f.dataUrl);
  const prompt = [
    "You are reviewing selected frames from a handball match video.",
    "Frames are labelled with their video second. The registered event",
    "is at second " + item.eventSeconds + " (type: " + item.type + ").",
    "Current clip window: start " + item.startSeconds + "s, end " +
      item.endSeconds + "s.",
    "Estimate a better clip window: start a little before the play",
    "develops and end a little after it resolves. Allowed range:",
    "start between " + item.minStartSeconds + "s and " +
      item.eventSeconds + "s; end between " + item.eventSeconds +
      "s and " + item.maxEndSeconds + "s.",
    "Do not identify people. If frames are unclear, keep the current",
    "window and say so. Reply with ONLY one JSON object:",
    '{"suggestedStartSeconds":number,"suggestedEndSeconds":number,' +
      '"confidence":0..1,"reason":"short text"}'
  ].join(" ");
  const content = [{ type: "text", text: prompt }];
  frameList.forEach(frame => {
    content.push({ type: "text", text: "Frame at " + frame.second + "s:" });
    content.push({ type: "image_url",
      image_url: { url: frame.dataUrl } });
  });
  return {
    model,
    messages: [{ role: "user", content }],
    max_tokens: NVIDIA_LIMITS.maxTokensPerClip,
    temperature: 0.1,
    stream: false
  };
}

function extractJsonObject(text) {
  const raw = String(text || "").trim()
    .replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const from = raw.indexOf("{"), to = raw.lastIndexOf("}");
  if (from < 0 || to <= from) return null;
  try { return JSON.parse(raw.slice(from, to + 1)); }
  catch (e) { return null; }
}

// Valida a resposta: fora do raio ou sem JSON = sem sugestao,
// nunca janela inventada.
export function parseNvidiaResponse(payload, item, options = {}) {
  const now = options.now || new Date().toISOString();
  const runId = options.runId || "";
  const choice = payload && Array.isArray(payload.choices)
    ? payload.choices[0] : null;
  const content = choice && choice.message ? choice.message.content : "";
  const text = Array.isArray(content)
    ? content.map(part => part && part.text || "").join(" ")
    : String(content || "");
  const parsed = extractJsonObject(text);
  const usage = isObj(payload && payload.usage) ? payload.usage : {};
  const tokens = {
    prompt: Math.max(0, Math.round(num(usage.prompt_tokens) || 0)),
    completion: Math.max(0, Math.round(num(usage.completion_tokens) || 0)),
    total: Math.max(0, Math.round(num(usage.total_tokens) ||
      (num(usage.prompt_tokens) || 0) + (num(usage.completion_tokens) || 0)))
  };
  if (!parsed)
    return { ok: false, error: "Resposta Nvidia sem JSON válido; " +
      "corte fica como está.", tokens };
  const start = num(parsed.suggestedStartSeconds);
  const end = num(parsed.suggestedEndSeconds);
  if (start === null || end === null)
    return { ok: false, error: "Resposta Nvidia sem janela; " +
      "corte fica como está.", tokens };
  // Prioridade 8: fora do raio REJEITA, nunca trunca para a janela
  // extrema. Truncar fabricava uma sugestao que o modelo nao fez.
  if (start < item.minStartSeconds || start > item.eventSeconds ||
      end < item.eventSeconds || end > item.maxEndSeconds)
    return { ok: false, error: "Resposta Nvidia fora do raio de " +
      "procura (" + item.minStartSeconds + "–" + item.eventSeconds +
      " / " + item.eventSeconds + "–" + item.maxEndSeconds +
      "s); rejeitada sem truncar e o corte fica como está.", tokens };
  const suggestedStart = Math.round(start);
  const suggestedEnd = Math.round(end);
  if (suggestedEnd <= suggestedStart)
    return { ok: false, error: "Janela Nvidia inválida; " +
      "corte fica como está.", tokens };
  const rawConfidence = num(parsed.confidence);
  if (rawConfidence !== null && (rawConfidence < 0 || rawConfidence > 1))
    return { ok: false, error: "Resposta Nvidia com confiança fora " +
      "de 0–1; rejeitada e o corte fica como está.", tokens };
  const score = clamp01(rawConfidence ?? 0.4);
  const changed = suggestedStart !== item.startSeconds ||
    suggestedEnd !== item.endSeconds;
  const evaluation = {
    clipId: item.clipId, status: item.status,
    currentStartSeconds: item.startSeconds,
    currentEndSeconds: item.endSeconds,
    suggestedStartSeconds: suggestedStart,
    suggestedEndSeconds: suggestedEnd,
    changed, score: round3(score)
  };
  const suggestion = changed
    ? HandballPostgameSync.normalizeLocalAnalysisSuggestion({
        clipId: item.clipId, runId,
        status: item.status === "confirmado" ? "medicao" : "proposta",
        currentStartSeconds: item.startSeconds,
        currentEndSeconds: item.endSeconds,
        suggestedStartSeconds: suggestedStart,
        suggestedEndSeconds: suggestedEnd,
        deltaStartSeconds: suggestedStart - item.startSeconds,
        deltaEndSeconds: suggestedEnd - item.endSeconds,
        confidence: score >= 0.72 ? "alta" : score >= 0.55 ? "media" : "baixa",
        score,
        evidence: [{ kind: "nvidia", side: "inicio",
          second: item.eventSeconds, strength: score,
          label: "Frames lidos pela Nvidia (POC)" }],
        reason: "Sugestão Nvidia (POC): " +
          String(parsed.reason || "janela proposta a partir dos frames")
            .slice(0, 180) + ". Só aplica se confirmares.",
        createdAt: now, updatedAt: now
      })
    : null;
  return { ok: true, evaluation, suggestion, tokens };
}

export function nvidiaBridgeOrigin(env = {}) {
  const win = env.window || (typeof window !== "undefined" ? window : null);
  const doc = env.document || (typeof document !== "undefined" ? document : null);
  const loc = env.location || (win && win.location) ||
    (typeof location !== "undefined" ? location : null);
  if (!win || !doc || !loc || !win.parent || win.parent === win) return "";
  let params;
  try { params = new URLSearchParams(loc.search || ""); }
  catch (e) { return ""; }
  if (params.get("hmNvidiaBridge") !== "1") return "";
  let referrerOrigin = "";
  try { referrerOrigin = new URL(doc.referrer || "").origin; }
  catch (e) { return ""; }
  return NVIDIA_BRIDGE_ORIGINS.includes(referrerOrigin) ? referrerOrigin : "";
}

export function isNvidiaBridgeMode(env = {}) {
  return !!nvidiaBridgeOrigin(env);
}

function bridgeRequest(path, payload, options = {}) {
  if (typeof options.bridgeRequest === "function")
    return options.bridgeRequest(path, payload, options);
  const win = options.window || (typeof window !== "undefined" ? window : null);
  const origin = options.bridgeOrigin || nvidiaBridgeOrigin(options);
  if (!win || !win.parent || win.parent === win || !origin)
    return Promise.reject(new Error("ponte local indisponivel"));
  const timeoutMs = Math.max(1000, Math.min(90000,
    Number(options.timeoutMs) || 60000));
  const id = "hm-nvidia-" + Date.now().toString(36) + "-" +
    Math.random().toString(36).slice(2, 10);
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      win.removeEventListener("message", onMessage);
      if (options.signal) options.signal.removeEventListener("abort", onAbort);
      fn(value);
    };
    const onAbort = () => finish(reject, new Error("cancelado"));
    const onMessage = event => {
      if (!event || event.origin !== origin || event.source !== win.parent) return;
      const data = event.data || {};
      if (data.type !== "hm-nvidia-bridge-response" || data.id !== id) return;
      finish(resolve, {
        status: Number(data.status) || 0,
        payload: isObj(data.payload) ? data.payload : null,
        viaBridge: true
      });
    };
    const timer = setTimeout(() =>
      finish(reject, new Error("ponte local sem resposta")), timeoutMs);
    win.addEventListener("message", onMessage);
    if (options.signal) {
      if (options.signal.aborted) { onAbort(); return; }
      options.signal.addEventListener("abort", onAbort, { once: true });
    }
    win.parent.postMessage({
      type: "hm-nvidia-bridge-request", id, path,
      payload: isObj(payload) ? payload : {}
    }, origin);
  });
}

async function helperRequest(path, payload, pair, options = {}) {
  const viaBridge = typeof options.bridgeRequest === "function" ||
    isNvidiaBridgeMode(options);
  if (viaBridge) return bridgeRequest(path, payload, options);
  const fetchImpl = options.fetchImpl ||
    (typeof fetch === "function" ? fetch : null);
  if (!fetchImpl) throw new Error("sem fetch");
  const timeoutMs = Math.max(1000, Math.min(90000,
    Number(options.timeoutMs) || 60000));
  const controller = typeof AbortController === "function"
    ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const onAbort = () => { if (controller) controller.abort(); };
  if (options.signal && controller)
    options.signal.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetchImpl(NVIDIA_LOCAL_BASE + path, {
      method: path === "/health" ? "GET" : "POST",
      headers: path === "/health"
        ? { "Accept": "application/json" }
        : { "Content-Type": "application/json", "Accept": "application/json",
            "X-HM-Pair": pair },
      body: path === "/health" ? undefined : JSON.stringify(payload || {}),
      signal: controller ? controller.signal : options.signal
    });
    let parsed = null;
    try { parsed = await response.json(); } catch (e) { parsed = null; }
    return { status: Number(response && response.status) || 0,
      payload: parsed, viaBridge: false };
  } finally {
    if (timer) clearTimeout(timer);
    if (options.signal && controller)
      options.signal.removeEventListener("abort", onAbort);
  }
}

function isSafariHttps(options = {}) {
  const ua = String(options.userAgent ||
    (typeof navigator !== "undefined" ? navigator.userAgent : ""));
  const protocol = String(options.locationProtocol ||
    (typeof location !== "undefined" ? location.protocol : ""));
  return protocol === "https:" && /Safari\//.test(ua) &&
    !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//.test(ua);
}

// UX de um clique: fora da ponte, Safari/HTTPS (ou browser sem codigo)
// nunca tenta a chamada directa que o Safari bloqueia. A accao e abrir a
// ponte ja activa com ?test=1; dentro dela o teste arranca sozinho. Com
// codigo noutro browser, o teste directo continua disponivel.
export function nvidiaTestAction(pairCode, options = {}) {
  const bridge = typeof options.bridgeRequest === "function" ||
    isNvidiaBridgeMode(options);
  const pair = String(pairCode || "").trim().toUpperCase();
  if (bridge) return { action: "direct", bridge: true, url: "" };
  if (isSafariHttps(options) || pair.length < 6)
    return { action: "bridge", bridge: false, url: NVIDIA_BRIDGE_TEST_URL };
  return { action: "direct", bridge: false, url: "" };
}

export function nvidiaHelperUnavailableMessage(options = {}) {
  if (isSafariHttps(options))
    return "No Safari o teste faz-se dentro da ponte local. Carrega " +
      "Abrir ponte e testar Nvidia: a ponte abre e o teste comeca la " +
      "dentro, sem codigo. Se a ponte nao abrir, corre o ajudante no " +
      "Terminal, cola a chave escondida e carrega outra vez.";
  return "Ajudante local Nvidia nao respondeu em " + NvidiaAdapter.helperBase.replace("http://","") + ". " +
    "Confirma no Terminal: 1/3 ajudante activo, 2/3 chave colada e Enter, " +
    "3/3 chave pronta. Mantem a janela aberta; isto nao testa nem expoe a chave.";
}

export async function probeNvidiaHelper(options = {}) {
  try {
    const result = await helperRequest("/health", {}, "", {
      ...options, timeoutMs: options.timeoutMs || 4000
    });
    const payload = result.payload || {};
    if (result.status === 200 && payload.helper === "handball-muse-nvidia-local")
      return { ok: true, state: payload.state || "active",
        keyReady: payload.keyReady !== false && payload.state !== "waiting_key",
        viaBridge: !!result.viaBridge,
        message: payload.state === "waiting_key"
          ? "Ajudante activo, mas o Terminal ainda esta a espera da chave. Cola a chave escondida e prime Enter."
          : "Ponte local Nvidia activa e chave pronta no Terminal." };
    return { ok: false, state: "erro", keyReady: false,
      viaBridge: !!result.viaBridge,
      message: "A porta 8765 respondeu, mas nao confirmou o ajudante handball_muse." };
  } catch (error) {
    return { ok: false, state: "sem-resposta", keyReady: false,
      viaBridge: false, message: nvidiaHelperUnavailableMessage(options) };
  }
}

export function classifyNvidiaError(status, message) {
  const text = String(message || "").slice(0, 180);
  if (status === 409)
    return { kind: "waiting_key", stop: true, message:
      "Ajudante activo, mas o Terminal ainda esta a espera da chave. " +
      "Cola a chave escondida no Terminal e prime Enter; depois testa outra vez." };
  if (status === 401 || status === 403)
    return { kind: "chave", stop: true, message:
      "Nvidia recusou a chave (HTTP " + status + "). Confirma a chave " +
      "guardada só neste Mac; o núcleo local continua disponível." };
  if (status === 429)
    return { kind: "limite", stop: true, message:
      "Nvidia atingiu o limite de pedidos (HTTP 429). Não repito " +
      "automaticamente; tenta mais tarde ou reduz os cortes do POC." };
  if (status === 404)
    return { kind: "modelo", stop: true, message:
      "Modelo Nvidia não encontrado (HTTP 404). Confirma o nome do " +
      "modelo de visão na tua conta; nada foi aplicado." };
  if (status >= 500)
    return { kind: "servidor", stop: false, message:
      "Nvidia com erro de servidor (HTTP " + status + "). " + text };
  if (status)
    return { kind: "pedido", stop: false, message:
      "Nvidia recusou o pedido (HTTP " + status + "). " + text };
  return { kind: "rede", stop: true, message:
    nvidiaHelperUnavailableMessage() + (text ? " " + text : "") +
    " O núcleo local continua disponível." };
}

// Teste real sem frames: no Safari vai pela ponte local; noutros
// browsers vai directo com codigo. O ajudante faz um pedido minimo de
// texto a Nvidia. /v1/models e publico e aceita ate chave invalida,
// por isso nao serve para validar.
export async function testNvidiaApiKey(pairCode, options = {}) {
  const pair = String(pairCode || "").trim().toUpperCase();
  const action = nvidiaTestAction(pair, options);
  const viaBridge = action.bridge;
  if (action.action === "bridge")
    return { ok: false, kind: "abrir-ponte", status: 0,
      action: "bridge", url: action.url,
      message: "A abrir a ponte local Nvidia; o teste comeca " +
        "automaticamente la dentro. Mantem o Terminal aberto. Se a " +
        "ponte nao abrir, corre o ajudante e carrega outra vez." };
  try {
    const result = await helperRequest("/test",
      { model: options.model || NVIDIA_DEFAULT_MODEL }, pair,
      { ...options, timeoutMs: options.timeoutMs || 50000 });
    const status = result.status;
    const payload = result.payload;
    const upstream = Number(payload && payload.status) || status;
    if (payload && payload.ok)
      return { ok: true, kind: "aceite", status: upstream,
        viaBridge: !!result.viaBridge,
        message: "Chave e modelo Nvidia aceites (" +
          (payload.model || NVIDIA_DEFAULT_MODEL) +
          "). Teste de texto minimo, sem frames. A chave ficou so no ajudante local deste Mac." };
    if (status === 409 || (payload && payload.kind === "waiting_key"))
      return { ok: false, kind: "waiting_key", status: 409,
        viaBridge: !!result.viaBridge,
        message: "Ajudante activo, mas o Terminal ainda esta a espera da chave. Cola a chave escondida no Terminal e prime Enter; depois testa outra vez." };
    if (status === 401 && payload && payload.kind === "emparelhamento")
      return { ok: false, kind: "emparelhamento", status,
        message: "Codigo de emparelhamento errado. Carrega Abrir ponte e testar Nvidia, sem codigo; a chave Nvidia nao foi testada." };
    if (upstream === 401 || upstream === 403)
      return { ok: false, kind: "chave", status: upstream,
        message: "Nvidia recusou a chave do ajudante local (HTTP " + upstream + "). Fecha o ajudante, corre outra vez e cola a chave completa escondida no Terminal." };
    if (upstream === 404)
      return { ok: false, kind: "modelo", status: upstream,
        message: "Modelo Nvidia nao encontrado (HTTP 404). Usa " + NVIDIA_DEFAULT_MODEL + " ou confirma o modelo na tua conta." };
    if (upstream === 429)
      return { ok: true, kind: "limite", status: upstream,
        message: "Chave reconhecida, mas a conta atingiu o limite Nvidia (HTTP 429). Tenta mais tarde." };
    return { ok: false, kind: "inconclusivo", status: upstream,
      message: "Teste Nvidia inconclusivo: ajudante local respondeu, Nvidia HTTP " + (upstream || "?") + ". Nao prova chave errada." };
  } catch (error) {
    return { ok: false, kind: "ajudante", status: 0,
      message: viaBridge
        ? "A ponte local Nvidia nao respondeu. Confirma que o Terminal continua aberto em 3/3 chave pronta e recarrega a ponte; isto nao testa nem expoe a chave."
        : nvidiaHelperUnavailableMessage(options) };
  }
}

// Executa o POC com fetch injectavel (testes usam mock; nunca há chave
// em testes). Consentimento e chave sao obrigatorios ANTES de qualquer
// pedido. Erros de chave/limite/modelo param a execucao sem repetir.
export async function runNvidiaPoc(options = {}) {
  const startedMs = Date.now();
  if (options.consent !== true)
    return { ok: false, blocked: "consentimento", requests: 0,
      error: "Sem consentimento explícito não envio frames para a " +
        "Nvidia. O núcleo local continua disponível." };
  const pairCode = String(options.pairCode || options.apiKey || "")
    .trim().toUpperCase();
  const action = nvidiaTestAction(pairCode, options);
  const viaBridge = action.bridge;
  if (action.action === "bridge")
    return { ok: false, blocked: "abrir-ponte", requests: 0,
      action: "bridge", url: action.url,
      error: "O POC faz-se dentro da ponte local. Carrega Abrir ponte " +
        "e testar Nvidia nas Definicoes; depois volta ao Video dentro " +
        "da ponte. O nucleo local nao precisa dele." };
  const items = (options.items || []).slice(0, NVIDIA_LIMITS.maxClips);
  const suggestions = {}, evaluations = [], failures = [];
  let requests = 0, framesSent = 0, bytesSent = 0;
  const tokens = { prompt: 0, completion: 0, total: 0 };
  for (const entry of items) {
    if (options.signal && options.signal.aborted) {
      failures.push({ clipId: entry.item.clipId, kind: "cancelado",
        message: "POC cancelado por ti." });
      break;
    }
    const frames = (entry.frames || [])
      .filter(f => f && f.dataUrl).slice(0, NVIDIA_LIMITS.framesPerClip);
    if (!frames.length) {
      failures.push({ clipId: entry.item.clipId, kind: "sem-frames",
        message: "Sem frames extraídos deste corte; nada enviado." });
      continue;
    }
    const requestBody = JSON.stringify(buildNvidiaRequest(entry.item, frames,
      { model: options.model }));
    const frameBytes = new TextEncoder().encode(requestBody).length;
    if (framesSent + frames.length > NVIDIA_LIMITS.maxFrames ||
        bytesSent + frameBytes > NVIDIA_LIMITS.maxTotalBytes) {
      failures.push({ clipId: entry.item.clipId, kind: "limite-local",
        message: "Limite local do POC atingido (frames/bytes); " +
          "restantes cortes não enviados." });
      break;
    }
    try {
      requests++;
      framesSent += frames.length;
      bytesSent += frameBytes;
      const result = await helperRequest("/chat",
        JSON.parse(requestBody), pairCode,
        { ...options, timeoutMs: NVIDIA_LIMITS.timeoutMs });
      const payload = result.payload;
      if (result.status < 200 || result.status >= 300) {
        const detail = payload && (payload.message || payload.detail ||
          (payload.error && (payload.error.message || payload.error))) || "";
        const classified = result.status === 401 && payload &&
            payload.kind === "emparelhamento"
          ? { kind: "emparelhamento", stop: true, message:
              "Codigo de emparelhamento errado. Usa a ponte local, sem codigo." }
          : classifyNvidiaError(result.status, detail);
        failures.push({ clipId: entry.item.clipId, ...classified });
        if (classified.stop) break;
        continue;
      }
      const parsed = parseNvidiaResponse(payload, entry.item,
        { runId: options.runId, now: options.now });
      tokens.prompt += parsed.tokens.prompt;
      tokens.completion += parsed.tokens.completion;
      tokens.total += parsed.tokens.total;
      if (!parsed.ok) {
        failures.push({ clipId: entry.item.clipId, kind: "resposta",
          message: parsed.error });
        continue;
      }
      evaluations.push(parsed.evaluation);
      if (parsed.suggestion)
        suggestions[entry.item.clipId] = parsed.suggestion;
    } catch (error) {
      const cancelled = options.signal && options.signal.aborted;
      const classified = cancelled
        ? { kind: "cancelado", stop: true, message: "POC cancelado por ti." }
        : classifyNvidiaError(0, error && error.message);
      failures.push({ clipId: entry.item.clipId, ...classified });
      if (classified.stop) break;
    } finally {
      if (typeof options.onProgress === "function")
        options.onProgress(requests, items.length);
    }
  }
  const apiSeconds = round1((Date.now() - startedMs) / 1000);
  const extractionSeconds = num(options.extractionSeconds) === null
    ? null : round1(Math.max(0, num(options.extractionSeconds)));
  const totalProcessingSeconds = extractionSeconds === null
    ? null : round1(extractionSeconds + apiSeconds);
  return {
    ok: evaluations.length > 0,
    suggestions, evaluations, failures,
    requests, framesSent, bytesSent, tokens,
    // processingSeconds = total quando a extraccao e conhecida (o que a
    // UI passa); sem ela e so API e totalProcessingSeconds fica null,
    // nunca apresentado como tempo total.
    processingSeconds: totalProcessingSeconds ?? apiSeconds,
    apiSeconds, extractionSeconds, totalProcessingSeconds
  };
}

// Comparacao fria Nvidia vs metodo local. Prioridade 8: SO sobre a
// interseccao exacta de confirmados independentes avaliados pelos dois
// metodos, com minimo de amostra para veredicto. Medicao local antiga
// sem avaliacoes nem clipIds nao prova o mesmo conjunto: nao compara.
// Custo EUR so existe se o utilizador definir preco por milhao de
// tokens; sem preco, custo = pedidos/tokens/frames, sem inventar EUR.
export function compareNvidiaVsLocal(clips, nvidia, local, options = {}) {
  const minimumConfirmed = Math.max(1, Math.round(
    num(options.minimumConfirmed) ?? NVIDIA_MIN_COMPARABLE_CONFIRMED));
  const nvidiaEvaluations = (nvidia && nvidia.evaluations) || [];
  const localEvaluations = local && Array.isArray(local.evaluations)
    ? local.evaluations : null;
  const eligible = evaluation => {
    const clip = (clips || {})[evaluation.clipId];
    if (!clip || clip.status !== "confirmado") return false;
    if (num(evaluation.currentStartSeconds) !== null &&
        Math.abs(num(evaluation.currentStartSeconds) - Number(clip.startSeconds)) > 0.01)
      return false;
    if (num(evaluation.currentEndSeconds) !== null &&
        Math.abs(num(evaluation.currentEndSeconds) - Number(clip.endSeconds)) > 0.01)
      return false;
    const provenance = clip.correctionProvenance || {};
    return provenance.inicio !== "analise-local" &&
      provenance.inicio !== "nvidia" &&
      provenance.fim !== "analise-local" && provenance.fim !== "nvidia";
  };
  const nvidiaEligible = nvidiaEvaluations.filter(eligible);
  const nvidiaIds = [...new Set(nvidiaEligible.map(e => e.clipId))].sort();
  let comparisonClipIds = [];
  let nvidiaMeasurement = HandballLocalAnalysis.measureSuggestions(
    clips, nvidiaEligible, { toleranceSeconds: 1 });
  let localMeasurement = null;
  let localComparable = false;
  if (localEvaluations) {
    const localEligible = localEvaluations.filter(eligible);
    const localIds = new Set(localEligible.map(e => e.clipId));
    comparisonClipIds = nvidiaIds.filter(id => localIds.has(id));
    const inSet = e => comparisonClipIds.includes(e.clipId);
    nvidiaMeasurement = HandballLocalAnalysis.measureSuggestions(
      clips, nvidiaEligible.filter(inSet), { toleranceSeconds: 1 });
    localMeasurement = HandballLocalAnalysis.measureSuggestions(
      clips, localEligible.filter(inSet), { toleranceSeconds: 1 });
    localComparable = comparisonClipIds.length > 0;
  } else if (local && local.measurement &&
      Array.isArray(local.measurement.clipIds) &&
      local.measurement.clipIds.length &&
      [...local.measurement.clipIds].sort().join(",") === nvidiaIds.join(",")) {
    // Medicao local guardada com o conjunto exacto: mesmo conjunto provado
    // pelos IDs, mesmo sem avaliacoes locais guardadas.
    comparisonClipIds = nvidiaIds;
    localMeasurement = local.measurement;
    localComparable = true;
  }
  const comparableConfirmed = comparisonClipIds.length;
  const sampleSufficient = localComparable &&
    comparableConfirmed >= minimumConfirmed;
  const price = num(options.pricePerMillionTokensEur);
  const totalTokens = nvidia && nvidia.tokens ? nvidia.tokens.total : 0;
  const estimatedCostEur = price !== null && price > 0 && totalTokens > 0
    ? Math.round(totalTokens / 1000000 * price * 10000) / 10000 : null;
  const apiSeconds = nvidia
    ? num(nvidia.apiSeconds) ?? num(nvidia.processingSeconds) : null;
  const extractionSeconds = num(options.extractionSeconds) ??
    (nvidia ? num(nvidia.extractionSeconds) : null);
  const totalProcessingSeconds = extractionSeconds === null ||
      apiSeconds === null ? null
    : round1(Math.max(0, extractionSeconds) + Math.max(0, apiSeconds));
  const localSeconds = local ? num(local.processingSeconds) : null;
  const verdict = (() => {
    if (!nvidiaIds.length)
      return "Sem cortes confirmados independentes avaliados pela " +
        "Nvidia: precisão por provar. Confirma cortes manualmente na " +
        "revisão (sugestão automática aplicada não conta) e repete o POC.";
    if (!localComparable)
      return "Sem medição local no mesmo conjunto: corre a análise " +
        "local (etapa 8) sobre estes confirmados e repete a comparação. " +
        "Medições de conjuntos diferentes não se comparam.";
    if (!sampleSufficient)
      return "Amostra insuficiente para veredicto: " + comparableConfirmed +
        " confirmado(s) comparável(is) no mesmo conjunto, mínimo " +
        minimumConfirmed + ". Os números são só leitura; não concluo " +
        "ganho nem perda da Nvidia com esta amostra.";
    const gain = (localMeasurement.suggestedMeanAbsTotal ?? 0) -
      (nvidiaMeasurement.suggestedMeanAbsTotal ?? 0);
    if (gain >= 1 && nvidiaMeasurement.regressions <=
        localMeasurement.regressions)
      return "Nvidia melhorou o erro médio em " + round1(gain) +
        "s face ao local nos mesmos " + comparableConfirmed +
        " confirmados. Ainda é POC: confirma com mais cortes antes " +
        "de usar por rotina.";
    if (gain <= -1)
      return "Nvidia pior que o método local nos mesmos " +
        comparableConfirmed + " confirmados (" + round1(-gain) +
        "s de erro médio a mais). Não compensa enviar frames; " +
        "fica o núcleo local.";
    return "Diferença pequena face ao método local nos mesmos " +
      comparableConfirmed + " confirmados: não justifica, por si, " +
      "enviar frames nem custo. Repete com mais confirmados se " +
      "quiseres decidir.";
  })();
  return {
    nvidiaMeasurement, localMeasurement,
    comparisonClipIds, comparableConfirmed, minimumConfirmed,
    sampleSufficient, localComparable,
    nvidiaSeconds: totalProcessingSeconds,
    nvidiaApiSeconds: apiSeconds,
    nvidiaExtractionSeconds: extractionSeconds,
    totalProcessingSeconds,
    localSeconds,
    requests: nvidia ? nvidia.requests : 0,
    framesSent: nvidia ? nvidia.framesSent : 0,
    bytesSent: nvidia ? nvidia.bytesSent : 0,
    tokens: nvidia ? nvidia.tokens : { prompt: 0, completion: 0, total: 0 },
    estimatedCostEur,
    privacy: "Local: 0 frames saem do Mac. Nvidia: " +
      (nvidia ? nvidia.framesSent : 0) + " frame(s) JPEG (" +
      Math.round((nvidia ? nvidia.bytesSent : 0) / 1024) +
      " KB) saíram do Mac para a Nvidia nesta execução, sem nomes " +
      "nem vídeo inteiro, mas com atletas visíveis — podem incluir " +
      "menores. Nos termos de teste a Nvidia pode recolher conteudo " +
      "para melhorar produtos/modelos; dados pessoais exigem " +
      "permissao expressa do servico.",
    verdict
  };
}

export function nvidiaPocSummary(poc) {
  const normalized = HandballPostgameSync.normalizeNvidiaPoc(poc);
  const suggestions = Object.values(normalized.suggestions);
  return {
    settings: normalized.settings,
    runs: normalized.runs,
    lastRun: normalized.runs.length
      ? normalized.runs[normalized.runs.length - 1] : null,
    proposed: suggestions.filter(s => s.status === "proposta").length,
    applied: suggestions.filter(s => s.status === "aplicada").length,
    ignored: suggestions.filter(s => s.status === "ignorada").length,
    measurement: normalized.runs.length
      ? normalized.runs[normalized.runs.length - 1].measurement : null
  };
}

// Aplicar/ignorar reutiliza a regra da etapa 8: so IDs pedidos, so
// cortes por rever, so sugestoes em proposta. Confirmados intactos.
export function applyNvidiaSuggestions(clips, suggestions, ids, options = {}) {
  return HandballLocalAnalysis.applyLocalAnalysisSuggestions(
    clips, suggestions, ids, { ...options, provenance: "nvidia" });
}
export const ignoreNvidiaSuggestions =
  HandballLocalAnalysis.ignoreLocalAnalysisSuggestions;

export const HandballNvidiaPoc = Object.freeze({
  NVIDIA_LOCAL_BASE, NVIDIA_BRIDGE_URL, NVIDIA_BRIDGE_TEST_URL,
  NVIDIA_BRIDGE_ORIGINS,
  NVIDIA_HEALTH_ENDPOINT, NVIDIA_ENDPOINT, NVIDIA_TEST_ENDPOINT,
  NVIDIA_MODELS_ENDPOINT, NVIDIA_DEFAULT_MODEL, NVIDIA_LIMITS,
  NVIDIA_MIN_COMPARABLE_CONFIRMED, nvidiaBridgeOrigin,
  isNvidiaBridgeMode, nvidiaTestAction, nvidiaHelperUnavailableMessage,
  probeNvidiaHelper,
  buildNvidiaPlan, buildNvidiaRequest, parseNvidiaResponse,
  classifyNvidiaError, testNvidiaApiKey, runNvidiaPoc, compareNvidiaVsLocal,
  nvidiaPocSummary, applyNvidiaSuggestions, ignoreNvidiaSuggestions
});
