// handball_muse modulo 21-bloqueio-local.mjs - etapa 1.1 pos-jogo.
// Login/bloqueio LOCAL deste aparelho: PIN com salt+hash PBKDF2 guardado
// so em localStorage proprio (nunca sincroniza, nunca entra em payload,
// fragmento, backup ou export). Ordem de onboarding do Andre: aparelho
// novo configura Google, inspecciona/confirma/sincroniza e so depois cria
// PIN; aberturas seguintes com Google completo pedem apenas PIN.
// A app carrega atras do ecra de bloqueio (boot nao espera pelo PIN), o
// desbloqueio vale para a sessao do separador e a inactividade nunca
// bloqueia a meio de jogo activo. Recuperacao sem apagar dados: codigo de
// recuperacao mostrado uma vez ou reconfiguracao Google exacta.
import { ctx, registerModule } from "./contexto.mjs?v=v8.69.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.69.0";

export const LOCK_STORAGE_KEY = "muse_andebol_lock_v1";
export const LOCK_SESSION_KEY = "hm-local-unlocked-v1";
export const IDLE_OPTIONS = Object.freeze([0, 5, 15, 30, 60, 120]);
const PBKDF2_ITERATIONS = 150000;
const FALLBACK_ITERATIONS = 12000;

export function normalizeIdleMinutes(value) {
  const n = Number(value);
  return IDLE_OPTIONS.includes(n) ? n : 30;
}
export function validatePin(pin) {
  const p = String(pin || "");
  if (!/^\d{4,8}$/.test(p)) return "PIN tem de ter 4 a 8 dígitos.";
  if (/^(\d)\1+$/.test(p)) return "PIN demasiado fraco: não uses o mesmo dígito repetido.";
  const seq = "0123456789", rev = "9876543210";
  if (seq.includes(p) || rev.includes(p)) return "PIN demasiado fraco: não uses uma sequência.";
  if (["1234", "4321", "1111", "0000", "1212", "2580"].includes(p))
    return "PIN demasiado comum. Escolhe outro.";
  return null;
}
export function shouldLock({ enabled, unlocked, idleMinutes, lastActivityAt, now, activeGame }) {
  if (!enabled || !unlocked) return false;
  if (activeGame) return false; // nunca a meio de jogo activo
  const idle = normalizeIdleMinutes(idleMinutes);
  if (!idle) return false;
  return Number(now) - Number(lastActivityAt || 0) >= idle * 60000;
}
export function sessionFingerprint(config) {
  return config && config.pinHash ? "hm-unlocked-v1:" + String(config.pinHash).slice(0, 24) : "";
}
export function normalizeRecoveryCode(code) {
  return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function generateRecoveryCode(randomBytes) {
  const bytes = randomBytes || secureRandomBytes(12);
  const chars = [...bytes].slice(0, 12).map(b => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]);
  return [chars.slice(0, 4).join(""), chars.slice(4, 8).join(""), chars.slice(8, 12).join("")].join("-");
}
export function constantTimeEqual(a, b) {
  const x = String(a || ""), y = String(b || "");
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x.charCodeAt(i % Math.max(1, x.length)) || 0) ^ (y.charCodeAt(i % Math.max(1, y.length)) || 0);
  return diff === 0 && x.length === y.length;
}
function secureRandomBytes(n) {
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== "function")
    throw new Error("Este browser não oferece aleatoriedade segura; PIN não foi guardado.");
  return c.getRandomValues(new Uint8Array(n));
}
const toB64 = bytes => {
  let s = ""; const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 0x8000)
    s += String.fromCharCode(...arr.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = text => Uint8Array.from(atob(String(text || "")), ch => ch.charCodeAt(0));
export async function hashSecret(secret, saltB64, iterations, algorithm) {
  const c = globalThis.crypto;
  if (!c || !c.subtle) throw new Error("Este browser não oferece hash seguro; PIN não foi guardado em claro.");
  const enc = new TextEncoder();
  const salt = saltB64 ? fromB64(saltB64) : secureRandomBytes(16);
  const rounds = Number(iterations) || PBKDF2_ITERATIONS;
  let derived, used = algorithm || "PBKDF2-SHA256";
  if (used === "PBKDF2-SHA256" && typeof c.subtle.importKey === "function" &&
      typeof c.subtle.deriveBits === "function") {
    try {
      const key = await c.subtle.importKey("raw", enc.encode(String(secret)), "PBKDF2", false, ["deriveBits"]);
      derived = await c.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256);
    } catch (e) { derived = null; }
  }
  if (!derived) {
    // Fallback (ex.: harness sem deriveBits): SHA-256 iterado com salt.
    // Continua sem PIN em claro; algoritmo fica registado na config.
    used = "SHA256-iterado";
    const fallbackRounds = Math.min(rounds, FALLBACK_ITERATIONS);
    let data = new Uint8Array([...salt, ...enc.encode(String(secret))]);
    for (let i = 0; i < fallbackRounds; i++)
      data = new Uint8Array(await c.subtle.digest("SHA-256", data));
    derived = data.buffer;
    return { salt: toB64(salt), hash: toB64(derived), iterations: fallbackRounds, algorithm: used };
  }
  return { salt: toB64(salt), hash: toB64(derived), iterations: rounds, algorithm: used };
}
export async function verifySecret(secret, record) {
  if (!record || !record.salt || !record.hash) return false;
  const got = await hashSecret(secret, record.salt, record.iterations, record.algorithm);
  return constantTimeEqual(got.hash, record.hash);
}
export async function createLockConfig(pin, idleMinutes, previous) {
  const error = validatePin(pin);
  if (error) throw new Error(error);
  const pinHash = await hashSecret(String(pin));
  const recoveryCode = generateRecoveryCode();
  const recoveryHash = await hashSecret(normalizeRecoveryCode(recoveryCode));
  const now = new Date().toISOString();
  return {
    config: {
      version: 1, enabled: true,
      pinSalt: pinHash.salt, pinHash: pinHash.hash, pinIterations: pinHash.iterations, pinAlgorithm: pinHash.algorithm,
      recoverySalt: recoveryHash.salt, recoveryHash: recoveryHash.hash,
      recoveryIterations: recoveryHash.iterations, recoveryAlgorithm: recoveryHash.algorithm,
      idleMinutes: normalizeIdleMinutes(idleMinutes),
      failedAttempts: 0, lockedUntil: 0,
      createdAt: (previous && previous.createdAt) || now, updatedAt: now
    },
    recoveryCode
  };
}

// ---------- UI / estado da sessao (so browser) ----------
const hasDom = typeof document !== "undefined" && typeof localStorage !== "undefined";
let config = null, configCorrupt = false, unlocked = false, lastActivityAt = Date.now();
let pendingRecoveryCode = null, pendingUnlockAfterRecovery = false;

function readConfig() {
  try {
    const raw = localStorage.getItem(LOCK_STORAGE_KEY);
    config = raw ? JSON.parse(raw) : null;
    configCorrupt = !!(raw && (!config || typeof config !== "object"));
  } catch (e) { config = null; configCorrupt = true; }
  return config;
}
function saveConfig() {
  if (config) localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config));
}
function lockEnabled() { return !!(config && config.enabled !== false && config.pinHash); }
function needsSetup() { return !config || configCorrupt || (config.enabled !== false && !config.pinHash); }
function driveConfigLocal() {
  if (ctx.driveConfig && Object.keys(ctx.driveConfig).length) return ctx.driveConfig;
  try { return JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}"); }
  catch (e) { return {}; }
}
function googleOnboarding() { return HandballDeviceSafety.googleOnboardingState(driveConfigLocal()); }
function needsGoogleOnboarding() { return !googleOnboarding().complete; }
export function isPreparedGame(g) {
  // Jogo deliberadamente preparado: ambos planteis com pelo menos sete
  // atletas identificadas. Casca vazia/incompleta nao dispensa login.
  if (!g || g.finished || !g.rosters) return false;
  const ready = roster => Array.isArray(roster) &&
    roster.filter(p => Array.isArray(p)
      ? String(p[1] || "").trim() && Number(p[0]) > 0
      : p && String(p.nome || p.name || "").trim()).length >= 7;
  return ready(g.rosters.MinhaEquipa) && ready(g.rosters["Adversário"]);
}
export function isRecordingGame(g) {
  // Dispensa de PIN para reload a meio de registo real ou jogo preparado
  // (plantéis prontos, 0 eventos, relogio a zero). Casca vazia nao abre.
  return !!(g && !g.finished &&
    ((Array.isArray(g.events) && g.events.length > 0) ||
     g.clockStart || Number(g.clockElapsed) > 0 || isPreparedGame(g)));
}
function activeGameNow() {
  try {
    const games = (ctx.store && ctx.store.games) || [];
    if (ctx.store && ctx.store.activeGameId)
      return games.some(g => g && g.id === ctx.store.activeGameId && isRecordingGame(g));
    // Antes do nucleo adoptado: emergencia local (mesma fonte do vigilante).
    const raw = localStorage.getItem("muse_andebol_v2");
    if (!raw) return false;
    const em = JSON.parse(raw);
    if (em && em.activeGame) return isRecordingGame(em.activeGame);
    const id = em && ((em.settings && em.settings.activeGameId) || em.activeGameId);
    if (!id || !Array.isArray(em.games)) return false;
    return isRecordingGame(em.games.find(x => x && x.id === id));
  } catch (e) { return false; }
}
function sessionUnlocked() {
  try {
    return lockEnabled() && sessionStorage.getItem(LOCK_SESSION_KEY) === sessionFingerprint(config);
  } catch (e) { return false; }
}
function markSessionUnlocked() {
  unlocked = true; lastActivityAt = Date.now();
  try {
    if (lockEnabled()) sessionStorage.setItem(LOCK_SESSION_KEY, sessionFingerprint(config));
  } catch (e) {}
}
function clearSessionUnlocked() {
  unlocked = false;
  try { sessionStorage.removeItem(LOCK_SESSION_KEY); } catch (e) {}
}
const el = id => document.getElementById(id);
function setLockMessage(text, isError) {
  const m = el("localLockMessage");
  if (!m) return;
  m.textContent = text || "";
  m.className = "localLockMessage" + (isError ? " error" : "");
}
function showLockView(view) {
  ["google", "setup", "unlock", "recovery", "code"].forEach(name => {
    const node = el("localLockView-" + name);
    if (node) node.hidden = name !== view;
  });
  const titles = {
    google: "Configurar Google",
    setup: "Criar PIN deste aparelho",
    unlock: "Entrar",
    recovery: "Recuperar acesso",
    code: "Guarda o código de recuperação"
  };
  const title = el("localLockTitle");
  if (title) title.textContent = titles[view] || "Entrar";
  const intro = el("localLockIntro");
  if (intro) intro.textContent = view === "google"
    ? "Primeiro os dados Google para sincronização. Depois crias o PIN e, nas aberturas seguintes, só o PIN é pedido. Os dados carregam atrás deste ecrã."
    : view === "setup"
      ? "Google já configurado e sincronizado neste aparelho. Cria agora o PIN para não voltar a pedir os dados Google."
      : "Introduz o PIN deste aparelho. Os dados Google já estão guardados aqui e não são pedidos outra vez.";
  const eyebrow = document.querySelector(".localLockEyebrow");
  if (eyebrow) eyebrow.textContent = view === "google"
    ? "handball_muse · primeiro acesso" : "handball_muse · login local";
}
function focusFirstLockField() {
  const visible = ["onboardingRole", "onboardingClientId", "localLockSetupPin", "localLockPin", "localLockRecoveryCode", "localLockCodeSaved"]
    .map(el).find(node => node && node.offsetParent !== null);
  if (visible) setTimeout(() => { try { visible.focus({ preventScroll: true }); } catch (e) {} }, 60);
}
function setBackgroundInert(on) {
  const overlay = el("localLockOverlay");
  if (!overlay || !document.body) return;
  [...document.body.children].forEach(node => {
    if (node === overlay || node.tagName === "SCRIPT" || node.tagName === "STYLE") return;
    if (on) {
      if (!node.dataset.hmLockInert) {
        node.dataset.hmLockInert = "1";
        node.dataset.hmLockAriaHidden = node.getAttribute("aria-hidden") || "";
        node.dataset.hmLockWasInert = ("inert" in node && node.inert) ? "1" : "";
      }
      if ("inert" in node) node.inert = true;
      node.setAttribute("aria-hidden", "true");
    } else if (node.dataset.hmLockInert) {
      if ("inert" in node) node.inert = node.dataset.hmLockWasInert === "1";
      if (node.dataset.hmLockAriaHidden) node.setAttribute("aria-hidden", node.dataset.hmLockAriaHidden);
      else node.removeAttribute("aria-hidden");
      delete node.dataset.hmLockInert;
      delete node.dataset.hmLockAriaHidden;
      delete node.dataset.hmLockWasInert;
    }
  });
}
function lockFocusable() {
  const overlay = el("localLockOverlay");
  if (!overlay) return [];
  return [...overlay.querySelectorAll(
    "button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex='-1'])")]
    .filter(node => !node.hidden && node.offsetParent !== null);
}
function trapLockFocus(ev) {
  const overlay = el("localLockOverlay");
  if (!overlay || overlay.hidden) return;
  if (ev.type === "focusin" && !overlay.contains(ev.target)) {
    ev.preventDefault(); focusFirstLockField(); return;
  }
  if (ev.type !== "keydown" || ev.key !== "Tab") return;
  const items = lockFocusable();
  if (!items.length) { ev.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1];
  if (ev.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
    ev.preventDefault(); last.focus();
  } else if (!ev.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
    ev.preventDefault(); first.focus();
  }
}
function showOverlay(view) {
  const overlay = el("localLockOverlay");
  if (!overlay) return;
  overlay.hidden = false;
  document.body.classList.add("hm-locked");
  setBackgroundInert(true);
  showLockView(view);
  renderLocalLockSettings();
  focusFirstLockField();
}
function hideOverlay() {
  const overlay = el("localLockOverlay");
  if (overlay) overlay.hidden = true;
  document.body.classList.remove("hm-locked");
  setBackgroundInert(false);
  setLockMessage("");
  ["onboardingClientId", "onboardingApiKey", "localLockPin", "localLockSetupPin", "localLockSetupPin2", "localLockRecoveryCode",
   "localLockRecoveryClientId", "localLockRecoveryApiKey", "localLockRecoveryPin",
   "localLockRecoveryPin2"].forEach(id => { const n = el(id); if (n) n.value = ""; });
  ["localLockRecoveryCodeShown", "onboardingInspectResult"].forEach(id => {
    const n = el(id); if (n) n.textContent = "";
  });
  pendingRecoveryCode = null; pendingUnlockAfterRecovery = false;
}
function lockNow(reason) {
  readConfig();
  if (!lockEnabled()) {
    if (needsGoogleOnboarding() && !activeGameNow()) { showOverlay("google"); return true; }
    hideOverlay(); return false;
  }
  if (activeGameNow()) {
    if (reason === "manual") setLockMessage("Jogo activo: o bloqueio nunca interrompe o registo. Bloqueia no fim do jogo.", true);
    markSessionUnlocked();
    hideOverlay();
    return false;
  }
  clearSessionUnlocked();
  showOverlay("unlock");
  if (reason === "idle") setLockMessage("Bloqueado por inactividade. Introduz o PIN para continuar; os dados continuam guardados.");
  return true;
}
function unlockAndHide() {
  markSessionUnlocked();
  if (needsGoogleOnboarding() && !activeGameNow()) showOverlay("google");
  else hideOverlay();
  renderLocalLockSettings();
}
export function continueAfterGoogleOnboarding() {
  readConfig();
  if (activeGameNow()) { hideOverlay(); return "active-game"; }
  if (needsGoogleOnboarding()) { showOverlay("google"); return "google"; }
  if (config && config.enabled === false) { unlocked = true; hideOverlay(); return "open"; }
  if (needsSetup()) { clearSessionUnlocked(); showOverlay("setup"); return "setup"; }
  if (lockEnabled() && !unlocked && !sessionUnlocked()) { showOverlay("unlock"); return "unlock"; }
  unlocked = true; hideOverlay(); return "open";
}
function lockoutRemainingMs() {
  return Math.max(0, Number(config && config.lockedUntil || 0) - Date.now());
}
async function registerFailure() {
  if (!config) return 0;
  config.failedAttempts = Number(config.failedAttempts || 0) + 1;
  let delay = 0;
  if (config.failedAttempts >= 3)
    delay = Math.min(60000, 5000 * Math.pow(2, config.failedAttempts - 3));
  config.lockedUntil = delay ? Date.now() + delay : 0;
  saveConfig();
  return delay;
}
async function registerSuccess() {
  if (!config) return;
  config.failedAttempts = 0; config.lockedUntil = 0;
  saveConfig();
}
function guardLockout() {
  const wait = lockoutRemainingMs();
  if (!wait) return false;
  setLockMessage("Demasiadas tentativas. Espera " + Math.ceil(wait / 1000) +
    " s e tenta outra vez. Nada foi apagado.", true);
  return true;
}
async function presentRecoveryCode(code, unlockAfter) {
  pendingRecoveryCode = code;
  pendingUnlockAfterRecovery = !!unlockAfter;
  const node = el("localLockRecoveryCodeShown");
  if (node) node.textContent = code;
  const saved = el("localLockCodeSaved");
  if (saved) saved.checked = false;
  showOverlay("code");
  setLockMessage("Este código só aparece agora. Guarda-o fora da app (não na conversa nem em fotografia com credenciais).");
}
async function handleSetup(ev) {
  ev.preventDefault();
  const pin = el("localLockSetupPin").value, pin2 = el("localLockSetupPin2").value;
  const idle = el("localLockSetupIdle") ? el("localLockSetupIdle").value : 30;
  const error = validatePin(pin);
  if (error) { setLockMessage(error, true); return; }
  if (pin !== pin2) { setLockMessage("Os dois PIN não coincidem.", true); return; }
  try {
    const created = await createLockConfig(pin, idle, config);
    config = created.config; configCorrupt = false;
    saveConfig();
    el("localLockSetupPin").value = ""; el("localLockSetupPin2").value = "";
    await presentRecoveryCode(created.recoveryCode, true);
  } catch (e) { setLockMessage(e.message || "Não foi possível criar o PIN.", true); }
}
async function handleUnlock(ev) {
  ev.preventDefault();
  readConfig();
  if (!lockEnabled()) { hideOverlay(); return; }
  if (guardLockout()) return;
  const pin = el("localLockPin").value;
  el("localLockPin").value = "";
  const ok = await verifySecret(pin, {salt:config.pinSalt,hash:config.pinHash,iterations:config.pinIterations,algorithm:config.pinAlgorithm}).catch(() => false);
  if (!ok) {
    const delay = await registerFailure();
    setLockMessage("PIN errado." + (delay ? " Espera " + Math.ceil(delay / 1000) + " s antes da próxima tentativa." : ""), true);
    focusFirstLockField();
    return;
  }
  await registerSuccess();
  unlockAndHide();
}
async function handleRecovery(ev) {
  ev.preventDefault();
  readConfig();
  if (!lockEnabled()) { showOverlay("setup"); return; }
  if (guardLockout()) return;
  const code = normalizeRecoveryCode(el("localLockRecoveryCode").value);
  const clientId = el("localLockRecoveryClientId").value.trim();
  const apiKey = el("localLockRecoveryApiKey").value.trim();
  const pin = el("localLockRecoveryPin").value, pin2 = el("localLockRecoveryPin2").value;
  el("localLockRecoveryClientId").value = ""; el("localLockRecoveryApiKey").value = "";
  const error = validatePin(pin);
  if (error) { setLockMessage(error, true); return; }
  if (pin !== pin2) { setLockMessage("Os dois PIN novos não coincidem.", true); return; }
  let proved = false;
  if (code) {
    proved = await verifySecret(code, {
      salt: config.recoverySalt, hash: config.recoveryHash,
      iterations: config.recoveryIterations, algorithm: config.recoveryAlgorithm
    }).catch(() => false);
  }
  if (!proved && clientId && apiKey) {
    // Reconfiguracao Google exacta: prova controlo da configuracao ja
    // guardada neste aparelho, sem apagar dados nem pedir isto no dia a dia.
    try {
      const drive = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}");
      proved = !!(drive.clientId && drive.apiKey &&
        constantTimeEqual(clientId, drive.clientId) && constantTimeEqual(apiKey, drive.apiKey));
    } catch (e) { proved = false; }
  }
  if (!proved) {
    const delay = await registerFailure();
    setLockMessage("Recuperação não confirmada: código errado ou configuração Google diferente da guardada." +
      (delay ? " Espera " + Math.ceil(delay / 1000) + " s." : "") + " Nada foi apagado.", true);
    return;
  }
  try {
    const created = await createLockConfig(pin, config.idleMinutes, config);
    config = created.config;
    saveConfig();
    el("localLockRecoveryCode").value = "";
    el("localLockRecoveryPin").value = ""; el("localLockRecoveryPin2").value = "";
    await presentRecoveryCode(created.recoveryCode, true);
  } catch (e) { setLockMessage(e.message || "Não foi possível redefinir o PIN.", true); }
}
function handleCodeSaved() {
  const saved = el("localLockCodeSaved");
  if (!saved || !saved.checked) {
    setLockMessage("Confirma que guardaste o código de recuperação para continuar.", true);
    return;
  }
  pendingRecoveryCode = null;
  if (pendingUnlockAfterRecovery) unlockAndHide();
  else if (needsGoogleOnboarding() && !activeGameNow()) showOverlay("google");
  else { hideOverlay(); renderLocalLockSettings(); }
  pendingUnlockAfterRecovery = false;
}
export function renderLocalLockSettings() {
  if (!hasDom) return;
  readConfig();
  const status = el("localLockStatus");
  if (status) {
    status.textContent = lockEnabled()
      ? "Login local activo neste aparelho · PIN com hash/salt (valor nunca mostrado) · " +
        (normalizeIdleMinutes(config.idleMinutes)
          ? "bloqueia após " + normalizeIdleMinutes(config.idleMinutes) + " min de inactividade, nunca a meio de jogo activo."
          : "sem bloqueio automático por inactividade.") +
        " Não sincroniza para a Drive."
      : config && config.enabled === false
        ? "Login local desactivado neste aparelho. Define um PIN para voltar a proteger a entrada."
        : "Login local por definir neste aparelho.";
  }
  const idle = el("localLockIdle");
  if (idle && document.activeElement !== idle)
    idle.value = String(normalizeIdleMinutes(config && config.idleMinutes));
  ["localLockCurrentPin", "localLockNewPin", "localLockNewPin2"].forEach(id => {
    const n = el(id); if (n && document.activeElement !== n) n.value = "";
  });
}
async function settingsChangePin() {
  readConfig();
  const current = el("localLockCurrentPin").value;
  const pin = el("localLockNewPin").value, pin2 = el("localLockNewPin2").value;
  const idle = el("localLockIdle") ? el("localLockIdle").value : 30;
  const error = validatePin(pin);
  if (error) { alertLockSettings(error); return; }
  if (pin !== pin2) { alertLockSettings("Os dois PIN novos não coincidem."); return; }
  if (lockEnabled()) {
    const ok = await verifySecret(current, {salt:config.pinSalt,hash:config.pinHash,iterations:config.pinIterations,algorithm:config.pinAlgorithm}).catch(() => false);
    if (!ok) { alertLockSettings("PIN actual errado. Nada foi alterado."); return; }
  }
  try {
    const created = await createLockConfig(pin, idle, config);
    config = created.config; configCorrupt = false;
    saveConfig();
    markSessionUnlocked();
    await presentRecoveryCode(created.recoveryCode, true);
  } catch (e) { alertLockSettings(e.message || "Não foi possível guardar o PIN."); }
}
function alertLockSettings(message) {
  const status = el("localLockStatus");
  if (status) status.textContent = "⚠ " + message;
  if (typeof ctx.mostrarMensagem === "function") ctx.mostrarMensagem(message);
}
async function settingsSaveIdle() {
  readConfig();
  if (!config) { alertLockSettings("Define primeiro o PIN."); return; }
  config.idleMinutes = normalizeIdleMinutes(el("localLockIdle").value);
  config.updatedAt = new Date().toISOString();
  saveConfig();
  lastActivityAt = Date.now();
  renderLocalLockSettings();
  alertLockSettings("Bloqueio por inactividade guardado: " +
    (config.idleMinutes ? config.idleMinutes + " min, nunca a meio de jogo activo." : "desligado."));
}
async function settingsDisable() {
  readConfig();
  if (!lockEnabled()) { alertLockSettings("Login local já está desactivado."); return; }
  const current = el("localLockCurrentPin").value;
  const ok = await verifySecret(current, {salt:config.pinSalt,hash:config.pinHash,iterations:config.pinIterations,algorithm:config.pinAlgorithm}).catch(() => false);
  if (!ok) { alertLockSettings("PIN actual errado. Login local continua activo."); return; }
  config = {
    version: 1, enabled: false, idleMinutes: normalizeIdleMinutes(config.idleMinutes),
    createdAt: config.createdAt || null, updatedAt: new Date().toISOString()
  };
  saveConfig();
  clearSessionUnlocked();
  if (needsGoogleOnboarding() && !activeGameNow()) showOverlay("google");
  else hideOverlay();
  renderLocalLockSettings();
  alertLockSettings("Login local desactivado neste aparelho. Dados e configuração Google intactos.");
}
async function settingsRegenerateRecovery() {
  readConfig();
  if (!lockEnabled()) { alertLockSettings("Define primeiro o PIN."); return; }
  const current = el("localLockCurrentPin").value;
  const ok = await verifySecret(current, {salt:config.pinSalt,hash:config.pinHash,iterations:config.pinIterations,algorithm:config.pinAlgorithm}).catch(() => false);
  if (!ok) { alertLockSettings("PIN actual errado. Código de recuperação não foi alterado."); return; }
  const code = generateRecoveryCode();
  const hashed = await hashSecret(normalizeRecoveryCode(code));
  config.recoverySalt = hashed.salt; config.recoveryHash = hashed.hash;
  config.recoveryIterations = hashed.iterations; config.recoveryAlgorithm = hashed.algorithm;
  config.updatedAt = new Date().toISOString();
  saveConfig();
  await presentRecoveryCode(code, true);
}
function checkIdleLock() {
  readConfig();
  if (activeGameNow()) {
    // Jogo activo manda: desbloqueia a sessao e o relogio de inactividade
    // so comeca a contar depois do fim do jogo.
    if (!unlocked) unlockAndHide();
    lastActivityAt = Date.now();
    return;
  }
  if (needsGoogleOnboarding() && (!lockEnabled() || unlocked ||
      (config && config.enabled === false))) {
    if (!el("localLockOverlay") || el("localLockOverlay").hidden ||
        (el("localLockView-google") && el("localLockView-google").hidden))
      showOverlay("google");
    return;
  }
  if (needsSetup() && !(config && config.enabled === false)) {
    if (!el("localLockOverlay") || el("localLockOverlay").hidden) showOverlay("setup");
    return;
  }
  if (lockEnabled() && unlocked && shouldLock({
    enabled: true, unlocked, idleMinutes: config.idleMinutes,
    lastActivityAt, now: Date.now(), activeGame: false
  })) lockNow("idle");
}
export function initLocalLock() {
  if (!hasDom) return null;
  readConfig();
  const bind = (id, event, fn) => { const n = el(id); if (n) n.addEventListener(event, fn); };
  bind("localLockSetupForm", "submit", handleSetup);
  bind("localLockUnlockForm", "submit", handleUnlock);
  bind("localLockRecoveryForm", "submit", handleRecovery);
  bind("localLockCodeContinueBtn", "click", handleCodeSaved);
  bind("localLockForgotBtn", "click", () => { showOverlay("recovery"); setLockMessage(""); });
  bind("localLockBackBtn", "click", () => { showOverlay("unlock"); setLockMessage(""); });
  bind("localLockChangePinBtn", "click", settingsChangePin);
  bind("localLockSaveIdleBtn", "click", settingsSaveIdle);
  bind("localLockDisableBtn", "click", settingsDisable);
  bind("localLockRegenerateBtn", "click", settingsRegenerateRecovery);
  bind("localLockNowBtn", "click", () => {
    if (activeGameNow()) { alertLockSettings("Jogo activo: bloqueio manual recusado para não interromper o registo."); return; }
    lockNow("manual");
  });
  ["pointerdown", "keydown", "touchstart", "wheel"].forEach(name =>
    document.addEventListener(name, () => { if (unlocked) lastActivityAt = Date.now(); }, { passive: true }));
  document.addEventListener("keydown", trapLockFocus, true);
  document.addEventListener("focusin", trapLockFocus, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkIdleLock();
  });
  window.addEventListener("pageshow", checkIdleLock);
  window.addEventListener("focus", checkIdleLock);
  setInterval(checkIdleLock, 15000);

  if (activeGameNow()) {
    // Reload a meio de jogo: nunca prender o registo atras do PIN.
    if (lockEnabled()) markSessionUnlocked(); else unlocked = true;
    hideOverlay();
  } else if (config && config.enabled === false) {
    unlocked = true;
    if (needsGoogleOnboarding()) showOverlay("google"); else hideOverlay();
  } else if (needsSetup()) {
    clearSessionUnlocked();
    showOverlay(needsGoogleOnboarding() ? "google" : "setup");
    if (configCorrupt)
      setLockMessage("Configuração de bloqueio ilegível neste aparelho. Os jogos não foram apagados; cria um PIN novo para continuar.", true);
  } else if (sessionUnlocked()) {
    unlocked = true; lastActivityAt = Date.now();
    if (needsGoogleOnboarding()) showOverlay("google"); else hideOverlay();
  } else {
    clearSessionUnlocked();
    showOverlay("unlock");
  }
  renderLocalLockSettings();
  return { enabled: lockEnabled(), unlocked };
}
export function localLockState() {
  readConfig();
  return {
    enabled: lockEnabled(), needsSetup: needsSetup() && !(config && config.enabled === false),
    googleComplete: !needsGoogleOnboarding(), googleStep: googleOnboarding().step,
    unlocked, idleMinutes: normalizeIdleMinutes(config && config.idleMinutes),
    activeGame: hasDom ? activeGameNow() : false
  };
}

export const HandballLocalLock = Object.freeze({
  LOCK_STORAGE_KEY, LOCK_SESSION_KEY, IDLE_OPTIONS,
  normalizeIdleMinutes, validatePin, shouldLock, sessionFingerprint, isPreparedGame, isRecordingGame,
  normalizeRecoveryCode, generateRecoveryCode, constantTimeEqual,
  hashSecret, verifySecret, createLockConfig,
  initLocalLock, lockNow, renderLocalLockSettings, localLockState,
  continueAfterGoogleOnboarding
});
if (hasDom) {
  ctx.HandballLocalLock = HandballLocalLock;
  registerModule("21-bloqueio-local.mjs", {
    initLocalLock, lockNow, renderLocalLockSettings, localLockState,
    continueAfterGoogleOnboarding
  });
  initLocalLock();
}
