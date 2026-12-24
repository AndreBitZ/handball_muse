// handball_muse modulo 23-onboarding-google.mjs.
// Fluxo unico pedido pelo Andre (23 dez 2026): um botao liga a conta,
// encontra a pasta existente, inspecciona so leitura, mostra a seguranca,
// confirma automaticamente apenas sem bloqueios/confirmacoes fortes e
// sincroniza. Risco para e pede confirmacao explicita no mesmo ecra;
// pasta manual so aparece se a procura autorizada falhar. Sem PIN.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.100.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.100.0";

const el = id => document.getElementById(id);
const call = (name, ...args) => callModule(name, ...args);
let busy = false;
let pickerAbort = null;
let flowStage = null; // connect|folder|inspect|confirm|sync|done
let manualFolderVisible = false;
let strongConfirmVisible = false;
let strongFingerprint = null;
let lastCredentialsConfigured = null;

function state() {
  return HandballDeviceSafety.googleOnboardingState(ctx.driveConfig || {});
}
function setMessage(text, isError) {
  const node = el("localLockMessage");
  if (!node) return;
  node.textContent = text || "";
  node.className = "localLockMessage" + (isError ? " error" : "");
}
function setStatus(text) {
  const node = el("onboardingStatus");
  if (node) node.textContent = text || "";
}
const STAGES = [
  ["connect", "Ligar conta Google"],
  ["folder", "Encontrar pasta handballmuse existente"],
  ["inspect", "Inspeccionar base — só leitura"],
  ["confirm", "Confirmar segurança"],
  ["sync", "Sincronizar"]
];
function stageIndex() {
  if (flowStage === "done") return STAGES.length;
  const i = STAGES.findIndex(([key]) => key === flowStage);
  return i < 0 ? -1 : i;
}
export function renderGoogleOnboarding() {
  const view = el("localLockView-google");
  if (!view) return state();
  const s = state();
  const current = stageIndex();
  const list = el("onboardingChecklist");
  if (list) {
    list.innerHTML = "";
    STAGES.forEach(([key, label], i) => {
      const done = s.complete || i < current ||
        (key === "folder" && s.folder && current < 0) ||
        (key === "confirm" && s.confirmed && current < 0) ||
        (key === "sync" && s.synced);
      const isCurrent = !s.complete && i === current;
      const li = document.createElement("li");
      li.className = done ? "done" : isCurrent ? "current" : "";
      li.textContent = (done ? "✓ " : isCurrent ? "→ " : "○ ") + label;
      list.appendChild(li);
    });
  }
  const role = el("onboardingRole");
  const savedRole = HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole) || "";
  if (role && document.activeElement !== role && role.dataset.dirty !== "1" &&
      !(role.value && role.value !== savedRole))
    role.value = savedRole;
  const name = el("onboardingDeviceName");
  if (name && document.activeElement !== name && name.dataset.dirty !== "1" &&
      !(name.value && name.value !== (ctx.driveConfig.deviceName || "")))
    name.value = ctx.driveConfig.deviceName || "";
  const clientState = el("onboardingClientIdState");
  if (clientState) clientState.textContent = "Client ID Google: " +
    (ctx.driveConfig.clientId ? "configurado neste aparelho (valor oculto)" : "por configurar");
  const keyState = el("onboardingApiKeyState");
  if (keyState) keyState.textContent = "API key Google: " +
    (ctx.driveConfig.apiKey ? "configurada neste aparelho (valor oculto)" : "por configurar");
  const credentialsConfigured = !!(ctx.driveConfig.clientId && ctx.driveConfig.apiKey);
  const details = el("onboardingCredentialsDetails");
  const summary = el("onboardingCredentialsSummary");
  if (summary) summary.textContent = credentialsConfigured
    ? "Dados Google guardados neste aparelho — alterar só se necessário"
    : "Dados Google por configurar — colar uma vez";
  if (details && lastCredentialsConfigured !== credentialsConfigured) {
    details.open = !credentialsConfigured;
    lastCredentialsConfigured = credentialsConfigured;
  }
  const disable = (id, off) => { const n = el(id); if (n) n.disabled = busy || !!off; };
  disable("onboardingStartBtn", false);
  const folderBtn = el("onboardingFolderBtn");
  if (folderBtn) {
    folderBtn.hidden = !manualFolderVisible;
    folderBtn.disabled = busy;
  }
  const confirmBtn = el("onboardingConfirmBtn");
  if (confirmBtn) {
    confirmBtn.hidden = !strongConfirmVisible;
    confirmBtn.disabled = busy;
  }
  const cancelPicker = el("onboardingCancelPickerBtn");
  if (cancelPicker) {
    cancelPicker.hidden = !pickerAbort;
    cancelPicker.disabled = !pickerAbort;
  }
  const shells = typeof ctx.shellSyncBlock === "function" ? ctx.shellSyncBlock() : [];
  const shellWarning = el("onboardingShellWarning"), shellBtn = el("onboardingDeleteShellsBtn");
  if (shellWarning) {
    shellWarning.hidden = !shells.length;
    shellWarning.textContent = shells.length
      ? "⚠ " + shells.length + " jogo(s) vazio(s) por terminar neste aparelho bloqueiam a primeira sincronização. Apaga só essas cascas vazias (0 eventos); jogos reais não são tocados. Depois carrega Ligar e sincronizar."
      : "";
  }
  if (shellBtn) {
    shellBtn.hidden = !shells.length;
    shellBtn.disabled = busy || !shells.length;
    shellBtn.textContent = "Apagar " + shells.length + " jogo(s) vazio(s) deste aparelho";
  }
  if (!busy) {
    if (s.complete) setStatus("Google configurado e sincronizado. A abrir no Hoje.");
    else if (strongConfirmVisible)
      setStatus("A inspecção encontrou um risco que exige a tua decisão. Lê o resumo e confirma só se for a base certa; nada foi gravado.");
    else if (manualFolderVisible)
      setStatus("A procura automática não encontrou uma pasta autorizada única. Escolhe a pasta manualmente ou corrige a conta e volta a Ligar e sincronizar.");
    else if (!s.credentials || !s.role)
      setStatus("Escolhe o papel e cola os dados Google uma vez. Depois é só Ligar e sincronizar.");
    else
      setStatus("Dados guardados neste aparelho. Carrega Ligar e sincronizar; a app faz o resto e pára se houver risco.");
  }
  return s;
}
function clearCredentialInputs() {
  ["onboardingClientId", "onboardingApiKey"].forEach(id => {
    const n = el(id); if (n) n.value = "";
  });
}
function saveCredentialsAndRole() {
  const role = HandballDeviceSafety.normalizeDeviceRole(el("onboardingRole") && el("onboardingRole").value);
  if (!role) throw new Error("Escolhe o papel deste aparelho: Ao vivo (iPad) ou Pós-jogo (Mac). Depois carrega Ligar e sincronizar.");
  if (role === "postgame" && ctx.store && ctx.store.activeGameId && ctx.game && !ctx.game.finished)
    throw new Error("Há um jogo ao vivo por terminar neste aparelho. Termina-o primeiro; Pós-jogo (Mac) não regista ao vivo.");
  const clientId = el("onboardingClientId").value.trim();
  const apiKey = el("onboardingApiKey").value.trim();
  const candidateClientId = clientId || ctx.driveConfig.clientId || "";
  const candidateApiKey = apiKey || ctx.driveConfig.apiKey || "";
  clearCredentialInputs();
  if (!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(candidateClientId)) {
    const details = el("onboardingCredentialsDetails");
    if (details) details.open = true;
    throw new Error("Falta um Client ID Google válido (termina em .apps.googleusercontent.com). Cola-o uma vez e volta a Ligar e sincronizar.");
  }
  if (String(candidateApiKey).length < 20) {
    const details = el("onboardingCredentialsDetails");
    if (details) details.open = true;
    throw new Error("Falta uma API key Google válida. Cola-a uma vez e volta a Ligar e sincronizar.");
  }
  const trustChanged = candidateClientId !== ctx.driveConfig.clientId ||
    candidateApiKey !== ctx.driveConfig.apiKey ||
    role !== ctx.driveConfig.deviceRole;
  if (trustChanged && typeof ctx.invalidateDriveTrust === "function")
    ctx.invalidateDriveTrust("onboarding-configuracao-mudou");
  ctx.driveConfig.clientId = candidateClientId;
  ctx.driveConfig.apiKey = candidateApiKey;
  ctx.driveConfig.deviceRole = role;
  ctx.driveConfig.deviceName = String(el("onboardingDeviceName").value || "").trim().slice(0, 60);
  ["onboardingRole", "onboardingDeviceName"].forEach(id => {
    const n = el(id); if (n) delete n.dataset.dirty;
  });
  call("saveDriveConfig");
  if (typeof ctx.renderDrive === "function") ctx.renderDrive();
  renderGoogleOnboarding();
}
function showInspection(r) {
  const box = el("onboardingInspectResult");
  if (!box) return;
  const lines = [
    "Inspecção só leitura — nada foi gravado na Drive.",
    r.remote ? HandballDeviceSafety.summaryText(r.summary) : "Base não encontrada nesta pasta.",
    HandballDeviceSafety.writerText(r.summary && r.summary.lastWriter)
  ];
  (r.assessment.blockers || []).forEach(x => lines.push("⛔ " + x));
  (r.assessment.strongConfirmations || []).forEach(x => lines.push("⚠ Confirmação forte: " + x));
  (r.assessment.warnings || []).forEach(x => lines.push("⚠ " + x));
  if (!r.assessment.blockers.length && !r.assessment.strongConfirmations.length)
    lines.push("✓ Sem bloqueios nem confirmações fortes: confirmação automática segura e sincronização a seguir.");
  box.textContent = lines.join("\n");
  box.style.whiteSpace = "pre-line";
}
function afterSync() {
  const s = renderGoogleOnboarding();
  if (!s.complete && typeof ctx.shellSyncBlock === "function" && ctx.shellSyncBlock().length) {
    setMessage("Sincronização parada pelas cascas vazias deste aparelho. Apaga-as no botão abaixo e carrega Ligar e sincronizar outra vez.", true);
    return false;
  }
  if (s.complete && typeof ctx.continueAfterGoogleOnboarding === "function") {
    flowStage = "done";
    setMessage("Google sincronizado. A abrir directamente no Hoje.");
    renderGoogleOnboarding();
    ctx.continueAfterGoogleOnboarding();
    return true;
  }
  return s.complete;
}
async function run(label, fn, after, onError) {
  if (busy) return;
  busy = true; renderGoogleOnboarding(); setStatus(label);
  try {
    const result = await fn();
    busy = false; pickerAbort = null;
    renderGoogleOnboarding();
    if (after) after(result);
  } catch (e) {
    busy = false; pickerAbort = null; clearCredentialInputs(); renderGoogleOnboarding();
    const msg = typeof ctx.translateDriveError === "function"
      ? ctx.translateDriveError(e) : (e.message || String(e));
    setMessage(msg, true);
    setStatus("Fluxo parado e app desbloqueada. Nada foi apagado; segue a instrução acima.");
    if (onError) onError(e);
  }
}
async function connectAndSync(opts) {
  const manualFolder = !!(opts && opts.manualFolder);
  const strongConfirmed = !!(opts && opts.strongConfirmed);
  saveCredentialsAndRole();
  if (state().complete) { afterSync(); return; }
  const shells = typeof ctx.shellSyncBlock === "function" ? ctx.shellSyncBlock() : [];
  if (shells.length)
    throw new Error("Há " + shells.length + " jogo(s) vazio(s) neste aparelho a bloquear a primeira sincronização. Apaga só essas cascas no botão abaixo e volta a Ligar e sincronizar; jogos reais não são tocados.");

  flowStage = "connect"; renderGoogleOnboarding();
  setStatus("A ligar à conta Google…");
  await call("driveAccessToken", false);

  flowStage = "folder"; renderGoogleOnboarding();
  if (!ctx.driveConfig.folderChosen || !ctx.driveConfig.folderId || manualFolder) {
    if (manualFolder) {
      setStatus("A abrir o selector da pasta handballmuse existente…");
      pickerAbort = typeof AbortController !== "undefined" ? new AbortController() : null;
      renderGoogleOnboarding();
      try {
        await call("chooseDriveFolder", msg => setStatus(msg),
          pickerAbort ? { signal: pickerAbort.signal } : {});
      } finally {
        pickerAbort = null;
      }
      manualFolderVisible = false;
    } else {
      setStatus("A procurar a pasta handballmuse existente já autorizada, só leitura…");
      try {
        await call("findAuthorizedDriveFolder", msg => setStatus(msg));
        manualFolderVisible = false;
      } catch (e) {
        manualFolderVisible = true;
        renderGoogleOnboarding();
        throw e;
      }
    }
  }

  flowStage = "inspect"; renderGoogleOnboarding();
  setStatus("A inspeccionar a base em só leitura…");
  const inspection = await call("inspectDriveBaseReadOnly");
  showInspection(inspection);
  const blockers = inspection.assessment.blockers || [];
  const strong = inspection.assessment.strongConfirmations || [];
  if (blockers.length) {
    strongConfirmVisible = false; strongFingerprint = null;
    renderGoogleOnboarding();
    throw new Error("Base com bloqueios de segurança; não foi confirmada nem sincronizada. Corrige pasta, conta ou papel e volta a Ligar e sincronizar. Nada foi gravado.");
  }
  const fingerprint = ctx.driveConfig.pendingInspection &&
    ctx.driveConfig.pendingInspection.fingerprint;
  if (strong.length && (!strongConfirmed || fingerprint !== strongFingerprint)) {
    strongConfirmVisible = true;
    strongFingerprint = fingerprint;
    renderGoogleOnboarding();
    setMessage("Inspecção concluída sem gravar. Há um risco a decidir: lê o resumo e carrega Confirmar esta base e sincronizar só se for a base certa.", true);
    return;
  }
  strongConfirmVisible = false; strongFingerprint = null;

  flowStage = "confirm"; renderGoogleOnboarding();
  setStatus(strong.length
    ? "A confirmar a base que aprovaste…"
    : "Inspecção segura. A confirmar automaticamente…");
  const confirmed = await call("confirmInspectedBase", {
    confirmedInFlow: true,
    automatic: !strong.length
  });
  if (!confirmed)
    throw new Error("A base não foi confirmada. Nada foi gravado; volta a Ligar e sincronizar.");

  flowStage = "sync"; renderGoogleOnboarding();
  setStatus("A sincronizar com a Drive…");
  await call("syncDriveDatabase", true);
  if (!afterSync())
    throw new Error("A sincronização não concluiu neste aparelho. Lê a mensagem de segurança acima e volta a Ligar e sincronizar; nada foi apagado.");
}
export function initGoogleOnboarding() {
  if (typeof document === "undefined") return null;
  const bind = (id, fn) => { const n = el(id); if (n) n.addEventListener("click", fn); };
  ["onboardingRole", "onboardingDeviceName"].forEach(id => {
    const n = el(id);
    if (n) ["input", "change"].forEach(ev => n.addEventListener(ev, () => { n.dataset.dirty = "1"; }));
  });
  bind("onboardingStartBtn", () => run("A ligar e sincronizar…", () => connectAndSync()));
  bind("onboardingConfirmBtn", () => run("A confirmar e sincronizar…",
    () => connectAndSync({ strongConfirmed: true })));
  bind("onboardingCancelPickerBtn", () => {
    if (pickerAbort) pickerAbort.abort();
  });
  bind("onboardingFolderBtn", () => run("A escolher a pasta e sincronizar…",
    () => connectAndSync({ manualFolder: true }), null, () => {
      const start = el("onboardingStartBtn");
      if (start && !start.disabled && typeof start.focus === "function")
        start.focus({ preventScroll: true });
    }));
  bind("onboardingDeleteShellsBtn", () => run("A apagar cascas vazias confirmadas…", async () => {
    const shells = typeof ctx.shellSyncBlock === "function" ? [...ctx.shellSyncBlock()] : [];
    for (const game of shells) await call("deleteEmptyGame", game.id);
    if (typeof ctx.render === "function") ctx.render();
    setMessage(ctx.shellSyncBlock().length
      ? "Ainda há cascas vazias por apagar. Nada real foi apagado."
      : "Cascas vazias apagadas. Agora carrega Ligar e sincronizar.");
  }));
  renderGoogleOnboarding();
  setInterval(() => {
    const overlay = el("localLockOverlay"), view = el("localLockView-google");
    if (overlay && !overlay.hidden && view && !view.hidden && !busy)
      renderGoogleOnboarding();
  }, 1000);
  if (typeof ctx.continueAfterGoogleOnboarding === "function")
    ctx.continueAfterGoogleOnboarding();
  return state();
}

export const HandballGoogleOnboarding = Object.freeze({
  renderGoogleOnboarding, initGoogleOnboarding, connectAndSync
});
if (typeof document !== "undefined") {
  ctx.HandballGoogleOnboarding = HandballGoogleOnboarding;
  registerModule("23-onboarding-google.mjs", {
    renderGoogleOnboarding, initGoogleOnboarding, connectAndSync
  });
  initGoogleOnboarding();
}
