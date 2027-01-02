// Componentes hm-*; texto/atributos escapados.
// Movimento D3motion v8.183.0: uma frase antes de animar — quando o
// treinador muda de separador, o painel entra 4px porque a ancora e o
// titulo ficam, deixando o destino legivel; quando toca num controlo,
// ele comprime no contacto porque o registo foi aceite, deixando o
// rotulo visivel; quando abre popup de consulta, o cartao sobe 8px
// porque nasceu do toque, deixando Cancelar/Fechar visivel. Ao vivo
// nao anima: interrupcao parte sempre do estado visivel.
export const MOTION_BUDGETS=Object.freeze({
 press:Object.freeze({min:90,max:150,value:120}),
 feedback:Object.freeze({min:160,max:240,value:200}),
 label:Object.freeze({min:240,max:280,value:260}),
 hover:Object.freeze({min:200,max:320,value:260}),
 panel:Object.freeze({min:350,max:550,value:420}),
 unfold:Object.freeze({min:480,max:780,value:700})});
export const MOTION_SENTENCES=Object.freeze([
 "Quando muda de separador, o painel entra de 4px abaixo para o lugar porque a ancora fica, deixando titulo e primeira accao visiveis.",
 "Quando toca num controlo, ele comprime no contacto para o estado seleccionado porque o toque foi aceite, deixando o rotulo visivel.",
 "Quando abre popup de consulta, o cartao sobe 8px para o centro porque nasceu do toque, deixando Cancelar ou Fechar visivel.",
 "Quando um valor entra em consulta, conta uma vez ate ao total porque e leitura nova, deixando denominador e rotulo visiveis.",
 "Quando arrasta o popup de video, ele segue o dedo para a nova posicao porque a geometria e do treinador, deixando Voltar ao normal visivel.",
 "Ao vivo nao anima: quando toca rapido ou cancela, o estado visivel muda ja para o estado final porque registar manda, deixando plantel e saida visiveis."]);
export function latestGuard(){let token=0;return Object.freeze({
 next:()=>++token,isCurrent:t=>t===token,invalidate:()=>++token});}
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

export const UI_CLASSES = Object.freeze({
  button: "hm-btn",
  buttonPrimary: "hm-btn hm-btn-primary",
  card: "hm-card",
  cardPad: "hm-card hm-card-pad",
  tabs: "hm-tabs",
  tab: "hm-tab",
  tabNav: "hm-tab hm-tab-nav",
  tabPanel: "hm-tab-panel",
  chip: "hm-chip",
  map: "hm-map",
  dialogOverlay: "hm-dialog-overlay",
  dialogCard: "hm-dialog-card",
  toast: "hm-toast"
});

export const cx = (...parts) => [...new Set(parts.flatMap(part =>
  String(part || "").split(/\s+/)).filter(Boolean))].join(" ");

const dataAttrs = (data = {}) => Object.entries(data)
  .filter(([, value]) => value !== undefined && value !== null && value !== false)
  .map(([key, value]) => {
    const name = String(key).replace(/[A-Z]/g, c => "-" + c.toLowerCase())
      .replace(/[^a-z0-9-]/gi, "-");
    return ` data-${name}="${esc(value === true ? "" : value)}"`;
  }).join("");

const genericAttrs = (attrs = {}) => Object.entries(attrs)
  .filter(([key, value]) => /^[a-z][a-z0-9-]*$/i.test(key) &&
    value !== undefined && value !== null && value !== false)
  .map(([key, value]) =>
    ` ${key.toLowerCase()}="${esc(value === true ? "" : value)}"`).join("");

const safeTag = (tag, allowed, fallback) =>
  allowed.includes(String(tag || "").toLowerCase())
    ? String(tag).toLowerCase() : fallback;

export function uiButton({
  label = "", bodyHtml = "", variant = "", className = "", id = "",
  type = "button", disabled = false, selected = null, ariaLabel = "",
  data = {}, attrs = {}
} = {}) {
  const classes = cx(UI_CLASSES.button,
    variant === "primary" ? UI_CLASSES.buttonPrimary : "", className);
  return `<button type="${esc(type)}" class="${esc(classes)}"` +
    `${id ? ` id="${esc(id)}"` : ""}${disabled ? " disabled" : ""}` +
    `${selected === null ? "" : ` aria-pressed="${selected ? "true" : "false"}"`}` +
    `${ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""}` +
    `${dataAttrs(data)}${genericAttrs(attrs)}>` +
    `${bodyHtml || esc(label)}</button>`;
}

export function uiCard({
  title = "", bodyHtml = "", className = "", id = "", headingLevel = 3,
  tag = "section", padded = false, attrs = {}
} = {}) {
  const level = Math.min(6, Math.max(2, Number(headingLevel) || 3));
  const el = safeTag(tag, ["section", "div", "article", "aside"], "section");
  const classes = cx(padded ? UI_CLASSES.cardPad : UI_CLASSES.card, className);
  return `<${el} class="${esc(classes)}"` +
    `${id ? ` id="${esc(id)}"` : ""}${genericAttrs(attrs)}>` +
    `${title ? `<h${level}>${esc(title)}</h${level}>` : ""}${bodyHtml}</${el}>`;
}

/** @param {any} options */
export function uiTabs({
  tabs = [], active = "", idPrefix = "hmTab", panelPrefix = "hmPanel",
  className = "", label = "", dataKey = "hmTab"
} = {}) {
  const current = tabs.some(tab => tab.key === active)
    ? active : (tabs[0] && tabs[0].key) || "";
  return `<div class="${esc(cx(UI_CLASSES.tabs, className))}" role="tablist"` +
    `${label ? ` aria-label="${esc(label)}"` : ""}>` +
    tabs.map(tab => {
      const selected = tab.key === current;
      return `<button type="button" role="tab" id="${esc(idPrefix)}-${esc(tab.key)}" ` +
        `class="${esc(cx(UI_CLASSES.button, UI_CLASSES.tab,
          selected ? UI_CLASSES.buttonPrimary : "", tab.className || ""))}" ` +
        `aria-selected="${selected}" aria-controls="${esc(panelPrefix)}-${esc(tab.key)}" ` +
        `tabindex="${selected ? "0" : "-1"}"${dataAttrs({ [dataKey]: tab.key })}>` +
        `${esc(tab.label)}</button>`;
    }).join("") + `</div>`;
}

export function uiTabPanel({
  key = "", active = "", idPrefix = "hmTab", panelPrefix = "hmPanel",
  title = "", bodyHtml = "", className = "", dataKey = "hmPanel"
} = {}) {
  const selected = key === active;
  return `<div class="${esc(cx(UI_CLASSES.tabPanel, className))}" role="tabpanel" ` +
    `id="${esc(panelPrefix)}-${esc(key)}" aria-labelledby="${esc(idPrefix)}-${esc(key)}"` +
    `${dataAttrs({ [dataKey]: key })}${selected ? "" : " hidden"}>` +
    `${title ? `<h3 class="videoPanelTitle">${esc(title)}</h3>` : ""}${bodyHtml}</div>`;
}

export function uiTabPanelOpen(options = {}) {
  return uiTabPanel(options).replace(/<\/div>$/, "");
}

export function uiChip({ label = "", value = "", bodyHtml = "", title = "",
  className = "", style = "", tag = "span", data = {}, attrs = {} } = {}) {
  const el = safeTag(tag, ["span", "button", "em", "small"], "span");
  const buttonAttrs = el === "button" ? ` type="button"` : "";
  const classes = cx(el === "button" ? UI_CLASSES.button : "",
    UI_CLASSES.chip, className);
  return `<${el}${buttonAttrs} class="${esc(classes)}"` +
    `${title ? ` title="${esc(title)}"` : ""}` +
    `${style ? ` style="${esc(style)}"` : ""}` +
    `${dataAttrs(data)}${genericAttrs(attrs)}>` +
    `${bodyHtml || esc(label)}` +
    `${value === "" ? "" : ` ${esc(value)}`}</${el}>`;
}

export function uiMapShell({ svgHtml = "", legendHtml = "", className = "",
  attrs = {} } = {}) {
  return `<div class="${esc(cx(UI_CLASSES.map, className))}"` +
    `${genericAttrs(attrs)}>${svgHtml}${legendHtml}</div>`;
}

export function mountConfirmDialog(doc, {
  message = "", confirmLabel = "Confirmar", cancelLabel = "Cancelar"
} = {}) {
  if (!doc || typeof doc.createElement !== "function") return null;
  const overlay = doc.createElement("div");
  overlay.className = UI_CLASSES.dialogOverlay;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-describedby", "appConfirmText");
  const card = doc.createElement("div");
  card.className = cx(UI_CLASSES.card, UI_CLASSES.dialogCard);
  const text = doc.createElement("p");
  text.id = "appConfirmText";
  text.textContent = String(message ?? "");
  const row = doc.createElement("div");
  row.className = "row hm-dialog-actions";
  const cancel = doc.createElement("button");
  cancel.type = "button";
  cancel.className = UI_CLASSES.button;
  cancel.textContent = cancelLabel;
  const ok = doc.createElement("button");
  ok.type = "button";
  ok.className = UI_CLASSES.buttonPrimary;
  ok.textContent = confirmLabel || "Confirmar";
  row.append(cancel, ok);
  card.append(text, row);
  overlay.appendChild(card);
  return { overlay, card, text, row, cancel, ok };
}

const premiumSeen=new Set();
/** @param {any} root */
export function enhancePremium(root=document){
 if(typeof document==="undefined"||!root?.querySelectorAll)return;
 const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(reduced||typeof requestAnimationFrame!=="function")return;
 root.querySelectorAll(".heroStat b").forEach(el=>{
  if(el.closest("#panel-live")||el.dataset.counted)return;
  const target=Number(String(el.textContent).replace(/[^0-9]/g,""));
  const key=(el.closest("[id]")?.id||"")+"|"+(el.nextElementSibling?.textContent||"");
  el.dataset.counted="1"; if(!target||target<2||premiumSeen.has(key))return;
  premiumSeen.add(key); const start=performance.now(),guard=latestGuard(),token=guard.next();
  el._hmCountGuard=guard;
  const tick=now=>{if(!guard.isCurrent(token)||!el.isConnected)return;
   const t=Math.min(1,(now-start)/MOTION_BUDGETS.panel.max);
   el.textContent=Math.round(target*(1-Math.pow(1-t,3))).toLocaleString("pt-PT");
   if(t<1)el._hmCountRaf=requestAnimationFrame(tick);else el._hmCountRaf=0};
  el._hmCountRaf=requestAnimationFrame(tick);
 });
}
if(typeof document!=="undefined"){
 let raf=0,latest=null;
 const cancelSpot=()=>{latest=null;if(raf)cancelAnimationFrame(raf);raf=0;};
 document.addEventListener("pointermove",e=>{
  const card=e.target.closest?.("#panel-inicio .dashCard,#panel-equipas .clubTeamCard,#panel-campeonatos .clubTeamCard");
  if(!card){cancelSpot();return;}
  latest={card,x:e.clientX,y:e.clientY};
  if(raf)return; raf=requestAnimationFrame(()=>{raf=0;const cur=latest;latest=null;
   if(!cur||!cur.card.isConnected)return;const r=cur.card.getBoundingClientRect();
   cur.card.style.setProperty("--mx",((cur.x-r.left)/r.width*100)+"%");
   cur.card.style.setProperty("--my",((cur.y-r.top)/r.height*100)+"%")});
 },{passive:true});
 document.addEventListener("pointercancel",cancelSpot,{passive:true});
 document.addEventListener("pointerleave",cancelSpot,{passive:true});
 const start=()=>{enhancePremium();new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{const el=/** @type {any} */(n);if(el.nodeType===1&&(el.matches?.(".heroStat")||el.querySelector?.(".heroStat b")))enhancePremium(el)}))).observe(document.body,{childList:true,subtree:true})};
 document.body?start():document.addEventListener("DOMContentLoaded",start,{once:true});
}
export const HandballUI = Object.freeze({
  UI_CLASSES, cx, uiButton, uiCard, uiTabs, uiTabPanel, uiTabPanelOpen, uiChip,
  uiMapShell, mountConfirmDialog, enhancePremium, MOTION_BUDGETS, MOTION_SENTENCES, latestGuard
});
