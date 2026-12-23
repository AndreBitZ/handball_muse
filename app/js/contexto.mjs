// handball_muse contexto.mjs - interface explicita partilhada entre modulos.
// Fase 2 completa: estado mutavel e funcoes registadas vivem aqui, importados
// por cada modulo. Nao ha globais partilhados; a unica ponte global e a dos
// handlers inline em main.mjs (abrirJogo/abrirPerfil*/fecharPerfil/filterValues).
export const ctx = {
  modules: {},
  lazyLoaded: {},
  // estado mutavel (antes globais classicos)
  store: null, game: null, contractReport: null,
  applyingRemote: false, localChangeCounter: 0,
  pendingResult: null, wakeLock: null, wizard: null, pendingShot: null,
  idbPromise: null, idbEntityStatus: "por verificar",
  lastAddAt: 0, lastAddKey: "", indSel: null, tlFilter: "Todos",
  driveConfig: {}, driveToken: null, driveTokenExpiry: 0,
  driveSyncPromise: null, driveSyncTimer: null,
  currentTab: "inicio", selectedGameId: null, lastMinuteTick: 0,
  trainingDraft: null, voiceRecognition: null, voicePending: null
};
export function registerModule(name, api) {
  ctx.modules[name] = Object.freeze(Object.keys(api));
  Object.assign(ctx, api);
  return Object.freeze(api);
}
export function callModule(name, ...args) {
  const fn = ctx[name];
  if (typeof fn !== "function") throw new Error("Modulo nao carregado: " + name);
  return fn(...args);
}
export function tryCallModule(name, fallback, ...args) {
  try {
    const fn = ctx[name];
    return typeof fn === "function" ? fn(...args) : fallback;
  } catch (e) { return fallback; }
}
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
  const masc = /\bmasc/.test(flat);
  if (/\bsub\s*18\b/.test(flat) || flat === "sub18") return masc ? "Sub18 Masculino" : "Sub18 Feminino";
  if (/\bsub\s*16\b/.test(flat) || flat === "sub16") return masc ? "Sub16 Masculino" : "Sub16 Feminino";
  if (/\b(senior|seniores)\b/.test(flat)) return masc ? "Sénior Masculino" : "Sénior Feminino";
  return raw;
}
export function fapKeyForEscalao(value, keyHint) {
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
export const ASSET_VERSION = "v8.85.0";
const LAZY_FILES = {
  relatorios: ["./05-relatorios-fap.mjs"],
  leitura: ["./14c-fase4-ui.mjs", "./15b-fase5-ui.mjs"],
  treino: ["./11-etapa3-treino.mjs"],
  // Prioridade 6: pos-jogo (24-30) fora do arranque/Ao vivo no iPad.
  // So carrega ao abrir a aba Video de um jogo terminado; 22 fica no
  // nucleo porque store/sync/apagamentos precisam dos metadados.
  posjogo: ["./24-cortes-automaticos.mjs", "./25-revisao-cortes.mjs",
    "./26-exportacao-cortes.mjs", "./27-consulta-cortes.mjs",
    "./28-analise-local-mp4.mjs", "./29-poc-nvidia.mjs",
    "./30-tracking-poc.mjs", "./31-video-abas-nvidia.mjs"]
};
const POSJOGO_APIS = [
  ["24-cortes-automaticos.mjs", "HandballAutomaticClips"],
  ["25-revisao-cortes.mjs", "HandballClipReview"],
  ["26-exportacao-cortes.mjs", "HandballClipExport"],
  ["27-consulta-cortes.mjs", "HandballClipConsultation"],
  ["28-analise-local-mp4.mjs", "HandballLocalAnalysis"],
  ["29-poc-nvidia.mjs", "HandballNvidiaPoc"],
  ["30-tracking-poc.mjs", "HandballTrackingPoc"],
  ["31-video-abas-nvidia.mjs", "HandballVideoTabs"]
];
// Retry automatico: 1a tentativa URL canonica versionada (cache SW exacto);
// se falhar online (cache incompleta/mista apos actualizacao), 2a tentativa
// com &retry= unico fura o cache-first do SW e vai a rede (Pages). Offline
// falha nas duas e o chamador mostra erro visivel com retry manual.
async function loadLazyFile(file) {
  try { return await import(file + "?v=" + ASSET_VERSION); }
  catch (first) {
    await new Promise(r => setTimeout(r, 400));
    return import(file + "?v=" + ASSET_VERSION + "&retry=" + Date.now());
  }
}
const LAZY_LOADERS = Object.fromEntries(Object.entries(LAZY_FILES).map(([name, files]) =>
  [name, async () => {
    if (name === "posjogo") {
      const mods = [];
      for (const f of files) mods.push(await loadLazyFile(f));
      mods.forEach((mod, i) => {
        const [file, api] = POSJOGO_APIS[i];
        if (!mod || !mod[api]) throw new Error("Modulo pos-jogo sem API: " + file);
        ctx[api] = mod[api];
        ctx.modules[file] = Object.freeze([api]);
      });
      return;
    }
    for (const f of files) await loadLazyFile(f);
  }]));
export const LAZY_MODULES = Object.freeze(Object.keys(LAZY_LOADERS));
// Devolve null se ja carregado (render sincrono preservado), senao Promise.
// Falha (offline/cache incompleta) nunca marca carregado: a promessa em
// curso e limpa para o chamador mostrar erro visivel e tentar outra vez.
ctx.lazyPromises = {};
ctx.lazyErrors = {};
export function ensureLazy(names) {
  const wanted = [...new Set(names || [])];
  const unknown = wanted.filter(n => !LAZY_LOADERS[n]);
  if (unknown.length)
    return Promise.reject(new Error("Modulo lazy desconhecido: " + unknown.join(", ")));
  const missing = wanted.filter(n => !ctx.lazyLoaded[n]);
  if (!missing.length) return null;
  return Promise.all(missing.map(n => {
    if (!ctx.lazyPromises[n]) {
      ctx.lazyPromises[n] = Promise.resolve()
        .then(() => LAZY_LOADERS[n]())
        .then(() => { ctx.lazyLoaded[n] = true; delete ctx.lazyErrors[n]; })
        .catch(err => {
          ctx.lazyLoaded[n] = false;
          const wrapped = new Error("Nao foi possivel carregar " + n +
            " (sem ligacao ou cache incompleta). Nada foi apagado; tenta outra vez. " +
            String((err && err.message) || err || ""));
          ctx.lazyErrors[n] = wrapped;
          throw wrapped;
        })
        .finally(() => { delete ctx.lazyPromises[n]; });
    }
    return ctx.lazyPromises[n];
  }));
}

// Pre-carregamento em idle (online, sem jogo activo): popula cache SW e
// modulos lazy antes do toque, sem bloquear primeiro ecra. Falha silenciosa:
// o toque posterior volta a tentar com retry automatico.
export function prefetchLazy() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (ctx.game && !ctx.game.finished) return;
  // Pos-jogo nunca entra no prefetch: nao pesar arranque/registo no iPad.
  const run = () => {
    const p = ensureLazy(LAZY_MODULES.filter(n => n !== "posjogo"));
    if (p) p.catch(() => {});
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 5000 });
  else setTimeout(run, 1500);
}
