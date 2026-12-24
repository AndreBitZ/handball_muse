// handball_muse 00d-componentes-ui.mjs - componentes de apresentacao.
// Arquitectura etapa 5: botoes, cartoes, abas, dialogos e mapas nascem
// aqui com classes hm-* e tokens CSS. Nao conhece dados, estado, Drive
// nem estatistica; texto/atributos sao escapados. bodyHtml/svgHtml sao
// HTML interno ja construido/escapado pelo chamador.
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

export const UI_CLASSES = Object.freeze({
  button: "hm-btn",
  buttonPrimary: "hm-btn hm-btn-primary primary",
  card: "hm-card",
  tabs: "hm-tabs",
  tab: "hm-tab",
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

export function uiButton({
  label = "", variant = "", className = "", id = "", type = "button",
  disabled = false, selected = null, ariaLabel = "", data = {}
} = {}) {
  const classes = cx(UI_CLASSES.button,
    variant === "primary" ? UI_CLASSES.buttonPrimary : "", className);
  return `<button type="${esc(type)}" class="${esc(classes)}"` +
    `${id ? ` id="${esc(id)}"` : ""}${disabled ? " disabled" : ""}` +
    `${selected === null ? "" : ` aria-pressed="${selected ? "true" : "false"}"`}` +
    `${ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""}${dataAttrs(data)}>` +
    `${esc(label)}</button>`;
}

export function uiCard({
  title = "", bodyHtml = "", className = "", id = "", headingLevel = 3
} = {}) {
  const level = Math.min(6, Math.max(2, Number(headingLevel) || 3));
  return `<section class="${esc(cx(UI_CLASSES.card, className))}"` +
    `${id ? ` id="${esc(id)}"` : ""}>` +
    `${title ? `<h${level}>${esc(title)}</h${level}>` : ""}${bodyHtml}</section>`;
}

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

// Variante para templates historicos que acrescentam o corpo e fecham
// o painel mais abaixo; mesma marcacao/classes de uiTabPanel.
export function uiTabPanelOpen(options = {}) {
  return uiTabPanel(options).replace(/<\/div>$/, "");
}

export function uiChip({ label = "", value = "", title = "", className = "",
  style = "" } = {}) {
  return `<span class="${esc(cx("chip", UI_CLASSES.chip, className))}"` +
    `${title ? ` title="${esc(title)}"` : ""}` +
    `${style ? ` style="${esc(style)}"` : ""}>${esc(label)}` +
    `${value === "" ? "" : ` ${esc(value)}`}</span>`;
}

export function uiMapShell({ svgHtml = "", legendHtml = "", className = "" } = {}) {
  return `<div class="${esc(cx("shotZoneMap", UI_CLASSES.map, className))}">` +
    `${svgHtml}${legendHtml}</div>`;
}

// Dialogo por DOM/textContent: a mensagem nunca passa por innerHTML.
// O chamador fica dono de foco, teclado e resolucao da promessa.
export function mountConfirmDialog(doc, {
  message = "", confirmLabel = "Confirmar", cancelLabel = "Cancelar"
} = {}) {
  if (!doc || typeof doc.createElement !== "function") return null;
  const overlay = doc.createElement("div");
  overlay.className = cx("appConfirmOverlay", UI_CLASSES.dialogOverlay);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-describedby", "appConfirmText");
  const card = doc.createElement("div");
  card.className = cx("appConfirmCard", UI_CLASSES.card, UI_CLASSES.dialogCard);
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

export const HandballUI = Object.freeze({
  UI_CLASSES, cx, uiButton, uiCard, uiTabs, uiTabPanel, uiTabPanelOpen, uiChip,
  uiMapShell, mountConfirmDialog
});
