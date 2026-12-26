// handball_muse modulo 21-bloqueio-local.mjs.
// Sem PIN/login local (decisao do Andre, 21 dez 2026): aparelho novo
// configura Google, inspecciona/confirma/sincroniza e depois abre
// directamente no Hoje; aparelho configurado abre sem pedir nada.
// Este modulo e apenas o gate de onboarding Google e a limpeza do
// estado PIN antigo. Nunca apaga jogos, configuracao Google, papel
// do aparelho nem dados Drive. Seguranca Drive/papel vive no modulo 20.
import { ctx, registerModule } from "./contexto.mjs?v=v8.125.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.125.0";

export const LEGACY_LOCK_STORAGE_KEY = "muse_andebol_lock_v1";
export const LEGACY_LOCK_SESSION_KEY = "hm-local-unlocked-v1";

const hasDom = typeof document !== "undefined" && typeof localStorage !== "undefined";
const el = id => document.getElementById(id);

export function clearLegacyPinState() {
  // Limpeza cirurgica: so as duas chaves do antigo PIN/sessao. Jogos
  // (muse_andebol_v2/IndexedDB), Google (muse_andebol_drive_v1), papel
  // e Drive ficam intactos.
  let removed = false;
  try {
    if (localStorage.getItem(LEGACY_LOCK_STORAGE_KEY) !== null) removed = true;
    localStorage.removeItem(LEGACY_LOCK_STORAGE_KEY);
  } catch (e) {}
  try { sessionStorage.removeItem(LEGACY_LOCK_SESSION_KEY); } catch (e) {}
  return removed;
}

function cloudConfigLocal() {
  if (ctx.driveConfig && Object.keys(ctx.driveConfig).length) return ctx.driveConfig;
  try { return JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}"); }
  catch (e) { return {}; }
}
function cloudAccountOnboarding() { return HandballDeviceSafety.cloudAccountOnboardingState(cloudConfigLocal()); }
function needsCloudAccountOnboarding() { return !cloudAccountOnboarding().complete; }

export function isPreparedGame(g) {
  if (!g || g.finished || !g.rosters) return false;
  const ready = roster => Array.isArray(roster) &&
    roster.filter(p => Array.isArray(p)
      ? String(p[1] || "").trim() && Number(p[0]) > 0
      : p && String(p.nome || p.name || "").trim()).length >= 7;
  return ready(g.rosters.MinhaEquipa) && ready(g.rosters["Adversário"]);
}
export function isRecordingGame(g) {
  // Jogo real/preparado nunca fica preso atras do onboarding Google.
  // Casca vazia nao dispensa a configuracao inicial.
  return !!(g && !g.finished &&
    ((Array.isArray(g.events) && g.events.length > 0) ||
     g.clockStart || Number(g.clockElapsed) > 0 || isPreparedGame(g)));
}
function activeGameNow() {
  try {
    const games = (ctx.store && ctx.store.games) || [];
    if (ctx.store && ctx.store.activeGameId)
      return games.some(g => g && g.id === ctx.store.activeGameId && isRecordingGame(g));
    const raw = localStorage.getItem("muse_andebol_v2");
    if (!raw) return false;
    const em = JSON.parse(raw);
    if (em && em.activeGame) return isRecordingGame(em.activeGame);
    const id = em && ((em.settings && em.settings.activeGameId) || em.activeGameId);
    if (!id || !Array.isArray(em.games)) return false;
    return isRecordingGame(em.games.find(x => x && x.id === id));
  } catch (e) { return false; }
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
function focusFirstGateField() {
  const visible = ["onboardingRole", "onboardingClientId"]
    .map(el).find(node => node && node.offsetParent !== null);
  if (visible) setTimeout(() => { try { visible.focus({ preventScroll: true }); } catch (e) {} }, 60);
}
function trapGateFocus(ev) {
  const overlay = el("localLockOverlay");
  if (!overlay || overlay.hidden) return;
  if (ev.type === "focusin" && !overlay.contains(ev.target)) {
    ev.preventDefault(); focusFirstGateField(); return;
  }
  if (ev.type !== "keydown" || ev.key !== "Tab") return;
  const items = [...overlay.querySelectorAll(
    "button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex='-1'])")]
    .filter(node => !node.hidden && node.offsetParent !== null);
  if (!items.length) { ev.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1];
  if (ev.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
    ev.preventDefault(); last.focus();
  } else if (!ev.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
    ev.preventDefault(); first.focus();
  }
}
function showCloudAccountGate() {
  const overlay = el("localLockOverlay");
  if (!overlay) return;
  overlay.hidden = false;
  document.body.classList.add("hm-locked");
  setBackgroundInert(true);
  const view = el("localLockView-google");
  if (view) view.hidden = false;
  const title = el("localLockTitle");
  if (title) title.textContent = "Configurar Google";
  const intro = el("localLockIntro");
  if (intro) intro.textContent =
    "Um só botão: Ligar e sincronizar. A app encontra a pasta, inspecciona em só leitura e abre no Hoje depois de sincronizar.";
  const eyebrow = document.querySelector(".localLockEyebrow");
  if (eyebrow) eyebrow.textContent = "handball_muse · primeiro acesso";
  focusFirstGateField();
}
function hideGate() {
  const overlay = el("localLockOverlay");
  if (overlay) overlay.hidden = true;
  document.body.classList.remove("hm-locked");
  setBackgroundInert(false);
  ["onboardingClientId", "onboardingApiKey"].forEach(id => {
    const n = el(id); if (n) n.value = "";
  });
  const result = el("onboardingInspectResult");
  if (result) result.textContent = "";
  const message = el("localLockMessage");
  if (message) { message.textContent = ""; message.className = "localLockMessage"; }
}

export function continueAfterCloudAccountOnboarding() {
  clearLegacyPinState();
  if (activeGameNow()) { hideGate(); return "active-game"; }
  if (needsCloudAccountOnboarding()) { showCloudAccountGate(); return "google"; }
  hideGate();
  return "open";
}
function checkGate() {
  // Sem inactividade nem bloqueio: so reavalia se o onboarding Google
  // continua em falta (ex.: configuracao removida) fora de jogo activo.
  if (activeGameNow() || !needsCloudAccountOnboarding()) { hideGate(); return; }
  const overlay = el("localLockOverlay");
  if (!overlay || overlay.hidden) showCloudAccountGate();
}
export function initAccessGate() {
  if (!hasDom) return null;
  clearLegacyPinState();
  document.addEventListener("keydown", trapGateFocus, true);
  document.addEventListener("focusin", trapGateFocus, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkGate();
  });
  window.addEventListener("pageshow", checkGate);
  window.addEventListener("focus", checkGate);
  const state = continueAfterCloudAccountOnboarding();
  return { pinEnabled: false, cloudComplete: !needsCloudAccountOnboarding(), state };
}
export function accessGateState() {
  return {
    pinEnabled: false, needsSetup: false,
    cloudComplete: !needsCloudAccountOnboarding(), cloudStep: cloudAccountOnboarding().step,
    unlocked: true, idleMinutes: 0,
    activeGame: hasDom ? activeGameNow() : false
  };
}

export const HandballAccessGate = Object.freeze({
  LEGACY_LOCK_STORAGE_KEY, LEGACY_LOCK_SESSION_KEY,
  clearLegacyPinState, isPreparedGame, isRecordingGame,
  initAccessGate, accessGateState, continueAfterCloudAccountOnboarding
});
if (hasDom) {
  ctx.HandballAccessGate = HandballAccessGate;
  registerModule("21-bloqueio-local.mjs", {
    initAccessGate, accessGateState, continueAfterCloudAccountOnboarding
  });
  initAccessGate();
}
