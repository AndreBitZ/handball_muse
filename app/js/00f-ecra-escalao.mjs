// handball_muse nucleo ecra: escalao canonico e preservacao de formulario
// (bloco C, extraido de contexto.mjs sem mudar comportamento).

// Labels vindos da recolha FAP podem vir sem acento ("Senior Feminino").
// Normalizar no consumo, sem reescrever a base: a forma canonica da app e
// sempre com acento e sem espaco em Sub18/Sub16.
export function normalizeEscalao(value, keyHint) {
  const raw = String(value || "").trim();
  const key = String(keyHint || "").trim().toLowerCase();
  if (!raw && key === "senior") return "Sénior Feminino";
  if (!raw && key === "sub18") return "Sub18 Feminino";
  const flat = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const masc = /\bmasc/.test(flat), misto = /\bmist/.test(flat);
  const suffix = misto ? " Misto" : masc ? " Masculino" : " Feminino";
  if (/\bsub\s*18\b/.test(flat) || flat === "sub18") return "Sub18" + suffix;
  if (/\bsub\s*16\b/.test(flat) || flat === "sub16") return "Sub16" + suffix;
  if (/\bsub\s*14\b/.test(flat) || flat === "sub14") return "Sub14" + suffix;
  if (/\bsub\s*12\b/.test(flat) || flat === "sub12") return "Sub12" + suffix;
  if (/\b(senior|seniores)\b/.test(flat)) return "Sénior" + suffix;
  return raw;
}
// Genero e atributo proprio da equipa, separado do escalao. O label
// legado ("Senior Feminino") continua a ser a chave de compatibilidade
// FAP/identidade; escalaoBase+genero sao a leitura explicita nova.
export const GENEROS = Object.freeze([
  { key: "feminino", label: "Feminino" },
  { key: "masculino", label: "Masculino" },
  { key: "misto", label: "Misto" }]);
export function normalizeGenero(value, escalaoHint) {
  const flat = String(value || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (/^masc/.test(flat)) return "masculino";
  if (/^mist/.test(flat)) return "misto";
  if (/^fem/.test(flat)) return "feminino";
  const esc = String(escalaoHint || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\bmasc/.test(esc)) return "masculino";
  if (/\bmist/.test(esc)) return "misto";
  if (/\bfem/.test(esc)) return "feminino";
  return "";
}
export function generoLabel(value, escalaoHint) {
  return GENEROS.find(g => g.key === normalizeGenero(value, escalaoHint))?.label || "";
}
export function escalaoBase(value) {
  const esc = normalizeEscalao(value);
  return esc.replace(/\s+(Feminino|Masculino|Misto)$/i, "").trim() || esc;
}
export function escalaoComGenero(base, genero) {
  const b = escalaoBase(base), label = generoLabel(genero, base);
  return label ? b + " " + label : normalizeEscalao(base);
}
export function officialKeyForEscalao(value, keyHint) {
  const esc = normalizeEscalao(value, keyHint);
  return esc === "Sénior Feminino" ? "senior" : esc === "Sub18 Feminino" ? "sub18" : null;
}
// Preservacao de formulario/pesquisa/filtros num redesenho da mesma aba
// (diferidos FAP/treinos, meia-noite, retomar). Captura por id; detalhes e
// foco/seleccao incluidos. Nao guarda dados da base, so estado do ecra.
export function captureFormState(root) {
  if (!root || typeof root.querySelectorAll !== "function") return null;
  const fields = {};
  root.querySelectorAll("input[id],select[id],textarea[id]").forEach(el => {
    // Credenciais nunca sao capturadas nem repostas num redesenho.
    if (el.type === "password") return;
    let defaultValue = el.defaultValue;
    if (el.tagName === "SELECT") {
      const def = [...el.options].find(o => o.defaultSelected) || el.options[0];
      defaultValue = def ? def.value : "";
    }
    fields[el.id] = { value: el.value, checked: !!el.checked,
      defaultValue, defaultChecked: !!el.defaultChecked,
      selected: el.multiple ? [...el.selectedOptions].map(o => o.value) : null };
  });
  const details = [...root.querySelectorAll("details")].map(d => !!d.open);
  const active = typeof document !== "undefined" ? document.activeElement : null;
  return { fields, details, scrollY: typeof window !== "undefined" ? window.scrollY : 0,
    focusId: active && root.contains(active) ? active.id || "" : "",
    selStart: active && Number.isInteger(active.selectionStart) ? active.selectionStart : null,
    selEnd: active && Number.isInteger(active.selectionEnd) ? active.selectionEnd : null };
}
const escapeId = id => (typeof CSS !== "undefined" && CSS.escape)
  ? CSS.escape(id) : String(id).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
export function restoreFormState(root, state) {
  if (!root || !state) return;
  Object.entries(state.fields || {}).forEach(([id, saved]) => {
    const el = root.querySelector("#" + escapeId(id));
    if (!el) return;
    // Campo intocado usa o default novo do redesenho (data/epoca a
    // meia-noite, filtros da epoca actual); so o editado/focado e reposto.
    const untouched = state.focusId !== id &&
      ((el.type === "checkbox" || el.type === "radio")
        ? !!saved.checked === !!saved.defaultChecked
        : !el.multiple && saved.value === saved.defaultValue);
    if (untouched) return;
    if (el.type === "checkbox" || el.type === "radio") el.checked = !!saved.checked;
    else if (el.multiple && Array.isArray(saved.selected))
      [...el.options].forEach(o => { o.selected = saved.selected.includes(o.value); });
    else {
      let value = saved.value;
      if (/escalao/i.test(id)) value = normalizeEscalao(value);
      if (el.tagName === "SELECT" && ![...el.options].some(o => o.value === value)) return;
      el.value = value;
    }
  });
  [...root.querySelectorAll("details")].forEach((d, i) => {
    if (state.details && i in state.details) d.open = !!state.details[i];
  });
  if (typeof window !== "undefined" && Number.isFinite(state.scrollY))
    window.scrollTo({ top: state.scrollY, behavior: "auto" });
  if (state.focusId) {
    const el = root.querySelector("#" + escapeId(state.focusId));
    if (el && typeof el.focus === "function") {
      el.focus({ preventScroll: true });
      if (state.selStart != null && typeof el.setSelectionRange === "function") {
        try { el.setSelectionRange(state.selStart, state.selEnd ?? state.selStart); } catch (e) {}
      }
    }
  }
}
