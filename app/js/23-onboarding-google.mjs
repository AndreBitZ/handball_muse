// handball_muse modulo 23-onboarding-google.mjs.
// Ordem exacta do Andre: aparelho novo pede dados Google, papel, ligar
// conta, escolher pasta existente, inspeccionar so leitura, confirmar,
// sincronizar e depois abrir directamente no Hoje (sem PIN/login
// local). Aparelho configurado nao repete Google; retoma no passo em falta. Credenciais mascaradas e
// locais; campo vazio mantem valor guardado, nunca reposto.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.82.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.82.0";

const el = id => document.getElementById(id);
const call = (name, ...args) => callModule(name, ...args);
let busy = false;
let pickerAbort = null;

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
function stepRows(s) {
  const connected = !!(ctx.driveToken && Date.now() < ctx.driveTokenExpiry - 60000);
  return [
    ["Dados Google e papel", s.credentials && s.role, s.step === "credentials"],
    ["Ligar conta Google", connected || s.folder || s.confirmed || s.synced, s.step === "folder" && !connected],
    ["Procurar pasta handballmuse existente (3B)", s.folder, s.step === "folder" && connected],
    ["Inspeccionar base Drive — só leitura", s.inspected && !s.inspectionBlocked || s.confirmed || s.synced, s.step === "inspect"],
    ["Confirmar base inspeccionada", s.confirmed, s.step === "confirm"],
    ["Sincronizar agora", s.synced, s.step === "sync"]
  ];
}
export function renderGoogleOnboarding() {
  const view = el("localLockView-google");
  if (!view) return state();
  const s = state();
  const list = el("onboardingChecklist");
  if (list) {
    list.innerHTML = "";
    stepRows(s).forEach(([label, done, current], i) => {
      const li = document.createElement("li");
      li.className = done ? "done" : current ? "current" : "";
      li.textContent = (done ? "✓ " : current ? "→ " : "○ ") + (i + 1) + " · " + label;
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
  const connected = !!(ctx.driveToken && Date.now() < ctx.driveTokenExpiry - 60000);
  const disable = (id, off) => { const n = el(id); if (n) n.disabled = busy || !!off; };
  disable("onboardingSaveBtn", false);
  disable("onboardingConnectBtn", !(s.credentials && s.role));
  disable("onboardingFolderBtn", !(s.credentials && s.role));
  disable("onboardingFindFolderBtn", !(s.credentials && s.role));
  disable("onboardingInspectBtn", !(s.credentials && s.role && s.folder));
  disable("onboardingConfirmBtn", !(s.inspected && !s.inspectionBlocked && !s.confirmed));
  disable("onboardingSyncBtn", !s.confirmed);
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
      ? "⚠ " + shells.length + " jogo(s) vazio(s) por terminar neste aparelho bloqueiam a primeira sincronização. Apaga só essas cascas vazias (0 eventos); jogos reais não são tocados."
      : "";
  }
  if (shellBtn) {
    shellBtn.hidden = !shells.length;
    shellBtn.disabled = busy || !shells.length;
    shellBtn.textContent = "Apagar " + shells.length + " jogo(s) vazio(s) deste aparelho";
  }
  if (!busy) {
    if (s.complete) setStatus("Google configurado e sincronizado. A abrir no Hoje.");
    else if (s.step === "credentials") setStatus("Cola Client ID e API key, escolhe o papel e guarda. Valores já guardados não precisam de ser colados outra vez.");
    else if (s.step === "folder") setStatus(connected
      ? "Conta ligada. Carrega primeiro 3B · Procurar pasta existente autorizada; nunca uma pasta nova."
      : "Dados guardados. Liga a conta Google e carrega primeiro o botão 3B.");
    else if (s.step === "inspect") setStatus(s.inspectionBlocked
      ? "Inspecção com bloqueios: base vazia/paralela ou pasta/conta errada. Corrige e inspecciona outra vez; nada foi gravado."
      : "Pasta escolhida. Inspecciona a base em só leitura; nada é gravado.");
    else if (s.step === "confirm") setStatus("Confirma jogos, eventos e revisão inspeccionados antes de sincronizar.");
    else if (s.step === "sync") setStatus("Base confirmada. Sincroniza agora para abrir no Hoje.");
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
  if (!role) throw new Error("Escolhe o papel deste aparelho: Ao vivo (iPad) ou Pós-jogo (Mac).");
  if (role === "postgame" && ctx.store && ctx.store.activeGameId && ctx.game && !ctx.game.finished)
    throw new Error("Há um jogo ao vivo por terminar neste aparelho. Termina-o primeiro; Pós-jogo (Mac) não regista ao vivo.");
  const clientId = el("onboardingClientId").value.trim();
  const apiKey = el("onboardingApiKey").value.trim();
  const candidateClientId = clientId || ctx.driveConfig.clientId || "";
  const candidateApiKey = apiKey || ctx.driveConfig.apiKey || "";
  clearCredentialInputs();
  if (!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(candidateClientId))
    throw new Error("Client ID inválido. Tem de terminar em .apps.googleusercontent.com.");
  if (String(candidateApiKey).length < 20)
    throw new Error("API key inválida ou incompleta.");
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
  setMessage("Dados Google e papel guardados só neste aparelho. Agora liga a conta Google.");
}
async function run(label, fn, after, onError) {
  if (busy) return;
  busy = true; renderGoogleOnboarding(); setStatus(label);
  try {
    const result = await fn();
    busy = false; pickerAbort = null;
    renderGoogleOnboarding();
    if (after) after(result);
    else if (!state().complete) setMessage("");
  } catch (e) {
    busy = false; pickerAbort = null; clearCredentialInputs(); renderGoogleOnboarding();
    const msg = typeof ctx.translateDriveError === "function"
      ? ctx.translateDriveError(e) : (e.message || String(e));
    setMessage(msg, true); setStatus("Passo não concluído e app desbloqueada. Nada foi apagado nem gravado; segue a instrução acima e tenta outra vez.");
    if (onError) onError(e);
  }
}
function afterSync() {
  const s = renderGoogleOnboarding();
  if (!s.complete && typeof ctx.shellSyncBlock === "function" && ctx.shellSyncBlock().length) {
    setMessage("Sincronização parada pelas cascas vazias deste aparelho. Apaga-as no botão abaixo e sincroniza outra vez.", true);
    return;
  }
  if (s.complete && typeof ctx.continueAfterGoogleOnboarding === "function") {
    setMessage("Google sincronizado. A abrir directamente no Hoje.");
    ctx.continueAfterGoogleOnboarding();
  }
}
export function initGoogleOnboarding() {
  if (typeof document === "undefined") return null;
  const bind = (id, fn) => { const n = el(id); if (n) n.addEventListener("click", fn); };
  ["onboardingRole", "onboardingDeviceName"].forEach(id => {
    const n = el(id);
    if (n) ["input", "change"].forEach(ev => n.addEventListener(ev, () => { n.dataset.dirty = "1"; }));
  });
  bind("onboardingSaveBtn", () => run("A guardar dados Google e papel…", async () => {
    saveCredentialsAndRole();
    if (state().complete) afterSync();
  }));
  bind("onboardingConnectBtn", () => run("A ligar conta Google…", async () => {
    saveCredentialsAndRole();
    await call("driveAccessToken", true);
    setMessage("Conta Google ligada. Agora carrega primeiro 3B · Procurar pasta existente autorizada.");
  }));
  bind("onboardingCancelPickerBtn", () => {
    if (pickerAbort) pickerAbort.abort();
  });
  bind("onboardingFolderBtn", () => run("A abrir o selector da pasta handballmuse…", async () => {
    saveCredentialsAndRole();
    pickerAbort = typeof AbortController !== "undefined" ? new AbortController() : null;
    renderGoogleOnboarding();
    await call("chooseDriveFolder", msg => setStatus(msg),
      pickerAbort ? { signal: pickerAbort.signal } : {});
    renderGoogleOnboarding();
    setMessage("Pasta handballmuse escolhida. Agora carrega 4 · Inspeccionar base Drive — só leitura.");
  }, null, () => {
    const find = el("onboardingFindFolderBtn");
    if (find && !find.disabled && typeof find.focus === "function")
      find.focus({ preventScroll: true });
  }));
  bind("onboardingFindFolderBtn", () => run("A procurar pasta handballmuse já autorizada, só leitura…", async () => {
    saveCredentialsAndRole();
    await call("findAuthorizedDriveFolder", msg => setStatus(msg));
    renderGoogleOnboarding();
    setMessage("Pasta handballmuse existente encontrada sem criar nada. Agora carrega 4 · Inspeccionar base Drive — só leitura.");
  }));
  bind("onboardingInspectBtn", () => run("A inspeccionar a base Drive em só leitura…", async () => {
    const r = await call("inspectDriveBaseReadOnly");
    const box = el("onboardingInspectResult");
    if (box) {
      const lines = [
        "Inspecção só leitura — nada foi gravado na Drive.",
        r.remote ? HandballDeviceSafety.summaryText(r.summary) : "Base não encontrada nesta pasta.",
        HandballDeviceSafety.writerText(r.summary && r.summary.lastWriter)
      ];
      (r.assessment.blockers || []).forEach(x => lines.push("⛔ " + x));
      (r.assessment.strongConfirmations || []).forEach(x => lines.push("⚠ Confirmação forte: " + x));
      (r.assessment.warnings || []).forEach(x => lines.push("⚠ " + x));
      box.textContent = lines.join("\n");
      box.style.whiteSpace = "pre-line";
    }
    setMessage(r.assessment.blockers.length
      ? "Base com bloqueios de segurança. Não confirmes: corrige pasta, conta ou papel e inspecciona outra vez."
      : "Inspecção concluída sem gravar. Confirma a base inspeccionada.", !!r.assessment.blockers.length);
  }));
  bind("onboardingConfirmBtn", () => run("A confirmar a base inspeccionada…", async () => {
    const ok = await call("confirmInspectedBase");
    if (ok) setMessage("Base confirmada, ainda sem gravar. Agora sincroniza.");
  }));
  bind("onboardingSyncBtn", () => run("A sincronizar com a Drive…", async () => {
    await call("syncDriveDatabase", true);
  }, afterSync));
  bind("onboardingDeleteShellsBtn", () => run("A apagar cascas vazias confirmadas…", async () => {
    const shells = typeof ctx.shellSyncBlock === "function" ? [...ctx.shellSyncBlock()] : [];
    for (const game of shells) await call("deleteEmptyGame", game.id);
    if (typeof ctx.render === "function") ctx.render();
    setMessage(ctx.shellSyncBlock().length
      ? "Ainda há cascas vazias por apagar. Nada real foi apagado."
      : "Cascas vazias apagadas. Continua a configuração Google e sincroniza.");
  }));
  renderGoogleOnboarding();
  // Picker Google e sincronizacoes fora do assistente mudam o estado sem
  // evento proprio: refrescar so checklist/botoes, nunca campos secretos.
  setInterval(() => {
    const overlay = el("localLockOverlay"), view = el("localLockView-google");
    if (overlay && !overlay.hidden && view && !view.hidden) renderGoogleOnboarding();
  }, 1000);
  if (typeof ctx.continueAfterGoogleOnboarding === "function")
    ctx.continueAfterGoogleOnboarding();
  return state();
}

export const HandballGoogleOnboarding = Object.freeze({
  renderGoogleOnboarding, initGoogleOnboarding
});
if (typeof document !== "undefined") {
  ctx.HandballGoogleOnboarding = HandballGoogleOnboarding;
  registerModule("23-onboarding-google.mjs", {
    renderGoogleOnboarding, initGoogleOnboarding
  });
  initGoogleOnboarding();
}
