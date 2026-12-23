// handball_muse modulo 31-video-abas-nvidia.mjs - organizacao da aba
// Video por abas de trabalho; a chave Nvidia vive nas Definicoes.
// Trocar de aba apenas mostra/esconde paineis ja construidos: nao
// redesenha nem perde valores, filtros, consentimentos ou progresso.
import { escHtml } from "./01-utils-xg.mjs?v=v8.92.0";

export const VIDEO_WORK_TABS = Object.freeze([
  { key: "video", label: "Vídeo" },
  { key: "cortes", label: "Cortes" },
  { key: "rever", label: "Rever" },
  { key: "exportar", label: "Exportar" },
  { key: "avancado", label: "Avançado" }
]);
const TAB_KEYS = new Set(VIDEO_WORK_TABS.map(tab => tab.key));
export const isVideoWorkTab = key => TAB_KEYS.has(String(key || ""));

// Estado apenas do ecra, por jogo. Nao entra na base nem sincroniza.
const tabByGame = new Map();
export function rememberedVideoWorkTab(gameId) {
  const key = tabByGame.get(String(gameId || ""));
  return isVideoWorkTab(key) ? key : null;
}
export function rememberVideoWorkTab(gameId, key) {
  if (gameId && isVideoWorkTab(key)) tabByGame.set(String(gameId), key);
  return isVideoWorkTab(key) ? key : null;
}
export function initialVideoWorkTab(gameId, suggested) {
  return rememberedVideoWorkTab(gameId) ||
    (isVideoWorkTab(suggested) ? suggested : "video");
}

export function videoWorkTabsHtml(active) {
  const current = isVideoWorkTab(active) ? active : "video";
  return `<div class="videoWorkTabs" role="tablist" aria-label="Trabalho de vídeo">` +
    VIDEO_WORK_TABS.map(tab => {
      const selected = tab.key === current;
      return `<button type="button" role="tab" id="videoTab-${tab.key}" ` +
        `aria-selected="${selected}" aria-controls="videoPanel-${tab.key}" ` +
        `tabindex="${selected ? "0" : "-1"}" data-video-work-tab="${tab.key}" ` +
        `class="${selected ? "primary" : ""}">${escHtml(tab.label)}</button>`;
    }).join("") + `</div>`;
}

export function videoPanelOpenHtml(key, active, label) {
  const selected = key === active;
  return `<div class="videoWorkPanel" role="tabpanel" id="videoPanel-${key}" ` +
    `aria-labelledby="videoTab-${key}" data-video-work-panel="${key}"` +
    `${selected ? "" : " hidden"}><h3 class="videoPanelTitle">${escHtml(label)}</h3>`;
}

// step: [titulo, texto, abaDestino, rotuloBotao, idDestino]
export function videoNextBannerHtml(step) {
  if (!step) return "";
  const [title, text, targetTab, buttonLabel, targetId] = step;
  const button = targetTab && buttonLabel
    ? `<button type="button" class="primary" data-video-tab-go="${escHtml(targetTab)}"` +
      `${targetId ? ` data-video-target="${escHtml(targetId)}"` : ""}>${escHtml(buttonLabel)}</button>`
    : "";
  return `<div class="videoNext"><div><small>Próximo passo</small>` +
    `<b>${escHtml(title)}</b><p>${escHtml(text)}</p></div>${button}</div>`;
}

export function activateVideoWorkTab(root, gameId, key, options = {}) {
  if (!root || !isVideoWorkTab(key)) return false;
  root.querySelectorAll("[data-video-work-tab]").forEach(button => {
    const selected = button.dataset.videoWorkTab === key;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    button.classList.toggle("primary", selected);
    if (selected && options.focusTab) button.focus({ preventScroll: true });
  });
  root.querySelectorAll("[data-video-work-panel]").forEach(panel => {
    panel.hidden = panel.dataset.videoWorkPanel !== key;
  });
  rememberVideoWorkTab(gameId, key);
  if (options.targetId) {
    const target = root.querySelector("#" + options.targetId);
    if (target) {
      if (target.tagName === "DETAILS") target.open = true;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      const focusable = target.matches("input,select,textarea,button,[tabindex]")
        ? target : target.querySelector("h4,summary,input,select,textarea,button");
      if (focusable) focusable.focus({ preventScroll: true });
    }
  } else if (options.scrollTop) {
    const tabs = root.querySelector(".videoWorkTabs");
    if (tabs) tabs.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  return true;
}

export function bindVideoWorkTabs(root, gameId, deps = {}) {
  if (!root) return;
  const buttons = [...root.querySelectorAll("[data-video-work-tab]")];
  buttons.forEach((button, index) => {
    button.onclick = () => activateVideoWorkTab(
      root, gameId, button.dataset.videoWorkTab);
    button.onkeydown = event => {
      let next = null;
      if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
      else if (event.key === "ArrowLeft")
        next = (index - 1 + buttons.length) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      if (next === null) return;
      event.preventDefault();
      activateVideoWorkTab(root, gameId,
        buttons[next].dataset.videoWorkTab, { focusTab: true });
    };
  });
  root.querySelectorAll("[data-video-tab-go]").forEach(button => {
    button.onclick = () => {
      if (button.dataset.videoTabGo === "definicoes" &&
          typeof deps.goSettings === "function") {
        deps.goSettings(button.dataset.videoTarget || "");
        return;
      }
      activateVideoWorkTab(
        root, gameId, button.dataset.videoTabGo,
        { targetId: button.dataset.videoTarget || "", scrollTop: true });
    };
  });
}

// Avancado mostra apenas estado e atalho: o campo da chave vive nas
// Definicoes, para nao haver duas entradas nem valores duplicados.
export function nvidiaKeyStatusHtml(configured, canEdit) {
  if (!canEdit) return `<div class="videoCard nvidiaKeyCard" id="nvidiaKeyCard">
    <h4>API Nvidia — só no Mac</h4>
    <p class="hint">O ajudante local corre no Mac, a partir de <b>Mais → Definições → API Nvidia</b>.
    Nunca vem para este aparelho, para a Drive ou para a sincronização.
    O POC faz-se só no Mac e exige consentimento explícito em cada execução.</p></div>`;
  return `<div class="videoCard nvidiaKeyCard" id="nvidiaKeyCard">
    <h4>API Nvidia — estado</h4>
    <p class="hint" id="nvidiaVideoKeyState"><b>${configured
      ? "Ponte local activa ou ajudante emparelhado neste Mac."
      : "Ajudante local por iniciar neste Mac."}</b></p>
    <p class="hint">O campo da chave está nas <b>Definições</b>, não aqui.
    O POC continua nesta aba Avançado e exige consentimento explícito em cada execução.</p>
    <p class="row"><button type="button" class="primary" data-nvidia-settings-go>
      Abrir Definições — API Nvidia</button></p>
  </div>`;
}

export function videoNextByTab(state) {
  const { canEdit, hasFonte, hasLocalVideo, offsetsOk, videoUrl,
    savedClips, proposed, confirmed, clipsStale, nvidiaConfigured } = state;
  const savedCount = Array.isArray(savedClips) ? savedClips.length
    : Number(savedClips) || 0;
  return {
    video:!canEdit?(savedCount?
      ["Ver os cortes","No iPad, os cortes e a Minha selecção estão em Exportar.","exportar","Ir para Exportar","videoStepVer"]
      :["Esperar pelo Mac","Os cortes aparecem após gerar e sincronizar no Mac.","","",""])
      :!hasFonte?["Ligar o vídeo","Cola o YouTube ou selecciona o MP4 nesta aba.","video","Ligar vídeo","videoUrlInput"]
      :(videoUrl&&!offsetsOk)?["Indicar o início das partes","Escreve onde começa cada parte no vídeo e guarda.","video","Indicar tempos","videoOffset1Input"]
      :["Vídeo pronto","Agora cria os cortes dos lances registados.","cortes","Ir para Cortes","videoStepCortes"],
    cortes:!canEdit?(savedCount?
      ["Ver os cortes","No iPad, consulta os cortes em Exportar.","exportar","Ir para Exportar","videoStepVer"]
      :["Esperar pelo Mac","Os cortes são criados no Mac e depois sincronizados.","","",""])
      :!savedCount?["Criar os cortes","Um toque cria cortes de todos os lances registados.","cortes","Criar cortes","automaticClipsGenerateBtn"]
      :clipsStale?["Regenerar os cortes","Algo mudou. Regenera os por rever; os revistos ficam intactos.","cortes","Regenerar cortes","automaticClipsGenerateBtn"]
      :proposed?["Rever "+proposed+" corte(s)","Confirma, corrige ou rejeita na aba Rever.","rever","Ir para Rever","videoStepRever"]
      :["Cortes revistos","Exporta MP4 ou vê os confirmados.","exportar","Ir para Exportar","videoStepExportar"],
    rever:!savedCount?["Criar cortes primeiro","Ainda não há cortes para rever.","cortes","Ir para Cortes","videoStepCortes"]
      :!canEdit?["Ver estados dos cortes","Estados vindos do Mac: por rever, confirmado ou rejeitado.","exportar","Ver cortes","videoStepVer"]
      :proposed?["Rever "+proposed+" corte(s)","Confirma os certos. Corrige ou rejeita os errados.","rever","Começar revisão","clipEstado"]
      :confirmed?["Exportar ou ver","Os cortes confirmados estão prontos.","exportar","Ir para Exportar","videoStepExportar"]
      :["Sem cortes confirmados","Volta a pôr cortes por rever ou regenera.","cortes","Ir para Cortes","videoStepCortes"],
    exportar:!savedCount?["Criar cortes primeiro","Ainda não há cortes para exportar ou ver.","cortes","Ir para Cortes","videoStepCortes"]
      :proposed&&canEdit?["Rever antes de exportar","Há "+proposed+" corte(s) por rever.","rever","Ir para Rever","videoStepRever"]
      :!canEdit?["Ver os cortes","Abre um corte ou a Minha selecção.","exportar","Ver cortes","videoStepVer"]
      :["Exportar ou ver","Exporta MP4 dos confirmados ou vê as sequências.","exportar","Exportar / ver","videoStepExportar"],
    avancado:!canEdit?["Avançado só no Mac","Análise local, Nvidia e tracking fazem-se no Mac. A chave Nvidia nunca vem para este aparelho.","","",""]
      :!nvidiaConfigured?["Abrir ponte local Nvidia nas Definições","Corre o ajudante, cola a chave no Terminal e abre a ponte local. No Safari o POC faz-se dentro da ponte, sem código.","definicoes","Ir para Definições","nvidiaBridgeBtn"]
      :!hasLocalVideo?["Seleccionar o MP4","Análise local, Nvidia e tracking precisam do MP4 nesta sessão do Mac.","video","Ir para Vídeo","videoStepFonte"]
      :!savedCount?["Criar cortes primeiro","O avançado trabalha sobre cortes já criados.","cortes","Ir para Cortes","videoStepCortes"]
      :confirmed<5?["Confirmar cortes primeiro","Para medir Nvidia contra o local são precisos pelo menos 5 confirmados independentes.","rever","Ir para Rever","videoStepRever"]
      :["Escolher análise opcional","Local não envia nada. Nvidia só com consentimento explícito em cada execução.","avancado","Ver POC Nvidia","nvidiaPocCard"]
  };
}

export const HandballVideoTabs = Object.freeze({
  VIDEO_WORK_TABS, isVideoWorkTab, rememberedVideoWorkTab,
  rememberVideoWorkTab, initialVideoWorkTab, videoWorkTabsHtml,
  videoPanelOpenHtml, videoNextBannerHtml, activateVideoWorkTab,
  bindVideoWorkTabs, videoNextByTab, nvidiaKeyStatusHtml
});
