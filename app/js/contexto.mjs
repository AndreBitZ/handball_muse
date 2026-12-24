// handball_muse contexto.mjs - interface explicita partilhada entre modulos.
// Arquitectura etapa 3: dominio/navegacao/sessao vivem no estado central
// (00c-estado-central.mjs) e mudam por accoes nomeadas. Os acessores
// ctx.store/game/currentTab/liveView/... sao compatibilidade para os
// modulos existentes: leem e escrevem na fonte unica, nunca numa copia.
// Infra-estrutura (tokens, handles, promessas) fica fora do estado central.
import { HandballCentralState } from "./00c-estado-central.mjs?v=v8.99.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.99.0";

const centralState = HandballCentralState.createCentralState();
const renderScheduler = HandballCentralState.createRenderScheduler({
  getVisibleView: () => centralState.getState().navigation.currentTab
});
const ACTIONS = HandballCentralState.ACTION_TYPES;

export function getCentralState() { return centralState.getState(); }
export function dispatchCentral(action) { return centralState.dispatch(action); }
export function subscribeCentral(listener) { return centralState.subscribe(listener); }
export function registerViewRenderer(view, renderer) {
  return renderScheduler.register(view, renderer);
}
export function requestRender(view, ...args) {
  return renderScheduler.request(view, ...args);
}
export function flushVisibleRender(...args) {
  return renderScheduler.flushVisible(...args);
}

// Etapas A/B: transaccao unica para mutacoes internas do jogo/store. O mutator
// trabalha no objecto vivo (identidade preservada para store/ecra), mas
// qualquer erro de contrato repõe o snapshot no mesmo objecto e nenhuma
// accao e despachada. Avisos nao bloqueiam o registo ao vivo; erros sim.
const cloneDomainValue = value => {
  if (value == null) return value;
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};
export function mutateGame(type, mutator, options = {}) {
  const game = options.game || centralState.getState().domain.game;
  if (!game || typeof game !== "object")
    throw new Error("Mutacao central sem jogo");
  if (typeof mutator !== "function")
    throw new Error("Mutacao central sem mutator");
  const snapshot = options.snapshot === false ? null : cloneDomainValue(game);
  const signatureBefore = typeof options.signature === "function"
    ? options.signature(game) : null;
  let result;
  try {
    result = mutator(game);
    if (result === false) {
      if (snapshot) {
        for (const key of Object.keys(game)) delete game[key];
        Object.assign(game, snapshot);
      }
      return false;
    }
    if (signatureBefore !== null && options.signature(game) === signatureBefore)
      return result === undefined ? true : result;
    const focus = typeof options.focus === "function"
      ? options.focus(result, game) : options.focus;
    const report = options.validate === "court"
      ? HandballContracts.validateCourtState(game)
      : options.validate === "lifecycle"
        ? HandballContracts.validateClockLifecycle(game)
        : options.validate === "reconciliation"
          ? HandballContracts.validateReconciliationState(game)
          : options.validate === "event"
        ? HandballContracts.validateRealtimeEvent(
            (game.events || []).find(e => String(e.id) === String(focus && focus.eventId)))
        : HandballContracts.validateGameMutation(game, focus || {});
    if (!report.ok) {
      const error = new Error("Contrato recusou mutacao " + type + ": " +
        report.errors.slice(0, 4).join("; "));
      error.validationReport = report;
      throw error;
    }
    centralState.dispatch({ type, payload: {
      gameId: game.id ?? null,
      eventId: focus && focus.eventId ? focus.eventId : null,
      team: options.team ?? null,
      events: Array.isArray(game.events) ? game.events.length : null
    }});
    return result === undefined ? true : result;
  } catch (error) {
    if (snapshot) {
      for (const key of Object.keys(game)) delete game[key];
      Object.assign(game, snapshot);
    }
    if (options.onError) options.onError(error);
    if (options.rethrow === false) return false;
    throw error;
  }
}
// Etapa B: transaccao unica para mutacoes da store (relogio/ciclo via
// jogo, atletas, sync/migracao/reconciliacao/importacao e pos-jogo).
// Snapshot completo ou por chaves; rollback no mesmo objecto para a
// identidade store/jogo/ecra nao mudar. Erros de contrato pre-existentes
// nao bloqueiam uma mutacao alheia: so erros NOVOS recusam e repõem.
function storeMutationReport(store, options) {
  const focus = typeof options.focus === "function"
    ? options.focus(store) : (options.focus || {});
  return options.validate === "athlete"
    ? HandballContracts.validateAthleteMutation(store, focus.athleteKey)
    : options.validate === "postgame"
      ? HandballContracts.validatePostgameMutation(store, focus.postgameGameId)
      : HandballContracts.validateStoreMutation(store, focus);
}
function restoreObjectInPlace(target, snapshot, keys) {
  if (Array.isArray(keys)) {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(snapshot, key))
        target[key] = snapshot[key];
      else delete target[key];
    }
    return;
  }
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, snapshot);
}
export function mutateStore(type, mutator, options = {}) {
  const store = options.store || centralState.getState().domain.store;
  if (!store || typeof store !== "object")
    throw new Error("Mutacao central sem store");
  if (typeof mutator !== "function")
    throw new Error("Mutacao central sem mutator");
  const keys = Array.isArray(options.snapshotKeys) ? options.snapshotKeys : null;
  const snapshot = options.snapshot === false ? null
    : keys
      ? Object.fromEntries(keys.filter(k =>
          Object.prototype.hasOwnProperty.call(store, k))
          .map(k => [k, cloneDomainValue(store[k])]))
      : cloneDomainValue(store);
  const errorsBefore = new Set(
    storeMutationReport(store, options).errors);
  let result;
  try {
    result = mutator(store);
    if (result === false) {
      if (snapshot) restoreObjectInPlace(store, snapshot, keys);
      return false;
    }
    const report = storeMutationReport(store, options);
    const newErrors = report.errors.filter(e => !errorsBefore.has(e));
    if (newErrors.length) {
      const error = new Error("Contrato recusou mutacao " + type + ": " +
        newErrors.slice(0, 4).join("; "));
      error.validationReport = report;
      throw error;
    }
    const focus = typeof options.focus === "function"
      ? options.focus(store) : (options.focus || {});
    centralState.dispatch({ type, payload: {
      gameId: focus.gameId ?? focus.postgameGameId ?? null,
      events: report.counts ? report.counts.eventos : null,
      games: report.counts ? report.counts.jogos : null,
      athletes: report.counts ? report.counts.atletas : null
    }});
    return result === undefined ? true : result;
  } catch (error) {
    if (snapshot) restoreObjectInPlace(store, snapshot, keys);
    if (options.onError) options.onError(error);
    if (options.rethrow === false) return false;
    throw error;
  }
}
// Substituicao inteira da store (adopcao/importacao/restauro): valida a
// candidata antes de a tornar fonte de verdade e despacha a accao B.
// Erros legados nao novos em relacao a store actual nao bloqueiam, para
// nao mudar o comportamento de restauros ja validados a montante.
export function replaceStore(type, nextStore, options = {}) {
  if (!nextStore || typeof nextStore !== "object")
    throw new Error("Substituicao central sem store");
  const current = centralState.getState().domain.store;
  const errorsBefore = current && typeof current === "object"
    ? new Set(storeMutationReport(current, options).errors) : new Set();
  const report = storeMutationReport(nextStore, options);
  const newErrors = report.errors.filter(e => !errorsBefore.has(e));
  if (newErrors.length && options.allowNewErrors !== true) {
    const error = new Error("Contrato recusou substituicao " + type + ": " +
      newErrors.slice(0, 4).join("; "));
    error.validationReport = report;
    if (options.onError) options.onError(error);
    if (options.rethrow === false) return false;
    throw error;
  }
  centralState.dispatch({ type, payload: {
    store: nextStore,
    events: report.counts ? report.counts.eventos : null,
    games: report.counts ? report.counts.jogos : null,
    athletes: report.counts ? report.counts.atletas : null
  }});
  return nextStore;
}
export const domainActions = ACTIONS;

export const ctx = {
  modules: {},
  // Etapa 4: APIs vivem em dominios congelados, nao copiadas para ctx.
  domains: { "ao-vivo": {}, equipas: {}, perfil: {}, video: {}, drive: {}, definicoes: {}, nucleo: {} },
  lazyLoaded: {},
  contractReport: null,
  applyingRemote: false, localChangeCounter: 0,
  wakeLock: null,
  idbPromise: null, idbEntityStatus: "por verificar",
  lastAddAt: 0, lastAddKey: "",
  driveConfig: {}, driveToken: null, driveTokenExpiry: 0,
  driveSyncPromise: null, driveSyncTimer: null,
  lastMinuteTick: 0,
  voiceRecognition: null,
  centralState,
  centralActionTypes: ACTIONS,
  dispatch: dispatchCentral,
  mutateGame,
  mutateStore,
  replaceStore,
  domainActions,
  getCentralState,
  subscribeCentral,
  registerViewRenderer,
  requestRender,
  flushVisibleRender,
  renderScheduler
};

// Acessor de compatibilidade: escrita = accao nomeada (sem accao quando
// o valor nao muda, para renders repetidos nao encherem o historico).
function centralAccessor(slice, key, type, payloadKey) {
  return {
    enumerable: true,
    configurable: true,
    get: () => centralState.getState()[slice][key],
    set: value => {
      if (Object.is(centralState.getState()[slice][key], value)) return;
      centralState.dispatch({ type, payload: { [payloadKey]: value } });
    }
  };
}
Object.defineProperties(ctx, {
  store: centralAccessor("domain", "store", ACTIONS.STORE_REPLACED, "store"),
  game: centralAccessor("domain", "game", ACTIONS.GAME_SELECTED, "game"),
  currentTab: centralAccessor("navigation", "currentTab", ACTIONS.TAB_CHANGED, "tab"),
  liveView: centralAccessor("navigation", "liveView", ACTIONS.LIVE_VIEW_CHANGED, "view"),
  selectedGameId: centralAccessor("navigation", "selectedGameId", ACTIONS.GAME_OPENED, "gameId"),
  pendingResult: centralAccessor("session", "pendingResult", ACTIONS.PENDING_RESULT_CHANGED, "value"),
  wizard: centralAccessor("session", "wizard", ACTIONS.WIZARD_CHANGED, "value"),
  pendingShot: centralAccessor("session", "pendingShot", ACTIONS.PENDING_SHOT_CHANGED, "value"),
  indSel: centralAccessor("session", "indSel", ACTIONS.INDIVIDUAL_SELECTION_CHANGED, "value"),
  tlFilter: centralAccessor("session", "tlFilter", ACTIONS.TIMELINE_FILTER_CHANGED, "value"),
  trainingDraft: centralAccessor("session", "trainingDraft", ACTIONS.TRAINING_DRAFT_CHANGED, "value"),
  voicePending: centralAccessor("session", "voicePending", ACTIONS.VOICE_PENDING_CHANGED, "value"),
  // Compatibilidade: _liveRenderDirty e a marca "live suja" do scheduler.
  _liveRenderDirty: {
    enumerable: true,
    configurable: true,
    get: () => renderScheduler.isDirty("live"),
    set: value => {
      if (value) renderScheduler.markDirty("live");
      else renderScheduler.clearDirty("live");
    }
  }
});
// Etapa 4: modulos de dominio pequenos (Ao vivo, Equipas, Perfil, Video,
// Drive, Definicoes). Cada API fica congelada em ctx.domains[dominio][modulo];
// callModule resolve pelo indice explicito. ctx.<funcao> e apenas um acessor
// de compatibilidade que le do registo (nunca uma copia/global cruzado) e
// cuja escrita regista override explicito (seam de testes).
const MODULE_DOMAINS = {
  "02-store-migracao.mjs": "nucleo", "03-live-core.mjs": "ao-vivo",
  "05-relatorios-fap.mjs": "equipas", "06-live-render.mjs": "ao-vivo",
  "00e-adaptadores.mjs": "adaptadores", "09-drive.mjs": "drive", "09c-nvidia-definicoes.mjs": "definicoes",
  "10-main-boot.mjs": "nucleo", "11-etapa3-treino.mjs": "equipas",
  "11b-etapa3-voz.mjs": "ao-vivo", "14c-fase4-ui.mjs": "ao-vivo",
  "15b-fase5-ui.mjs": "ao-vivo", "17b-pacote-ui.mjs": "equipas",
  "21-bloqueio-local.mjs": "definicoes", "23-onboarding-google.mjs": "definicoes",
  "24-cortes-automaticos.mjs": "video", "25-revisao-cortes.mjs": "video",
  "26-exportacao-cortes.mjs": "video", "27-consulta-cortes.mjs": "video",
  "28-analise-local-mp4.mjs": "video", "29-poc-nvidia.mjs": "video",
  "30-tracking-poc.mjs": "video", "31-video-abas-nvidia.mjs": "video"
};
const apiIndex = new Map();
export function domainOfModule(name, domain) {
  return domain || MODULE_DOMAINS[name] || "nucleo";
}
export function registerModule(name, api, domain) {
  const dom = domainOfModule(name, domain);
  if (!ctx.domains[dom]) ctx.domains[dom] = {};
  const frozen = Object.freeze({ ...api });
  ctx.domains[dom][name] = frozen;
  ctx.modules[name] = Object.freeze(Object.keys(api));
  for (const key of Object.keys(api)) {
    apiIndex.set(key, { domain: dom, module: name });
    if (!Object.prototype.hasOwnProperty.call(ctx, key)) {
      Object.defineProperty(ctx, key, {
        enumerable: true, configurable: true,
        get: () => {
          const ref = apiIndex.get(key);
          return ref ? ctx.domains[ref.domain][ref.module][key] : undefined;
        },
        set: value => registerModule("override:" + key, { [key]: value }, dom)
      });
    }
  }
  return frozen;
}
export function moduleApi(name) {
  const ref = apiIndex.get(name);
  return ref ? ctx.domains[ref.domain][ref.module][name] : undefined;
}
export function callModule(name, ...args) {
  const fn = moduleApi(name);
  if (typeof fn !== "function") throw new Error("Modulo nao carregado: " + name);
  return fn(...args);
}
export function tryCallModule(name, fallback, ...args) {
  try {
    const fn = moduleApi(name);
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
export const ASSET_VERSION = "v8.99.0";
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
        registerModule(file, { [api]: mod[api] }, "video");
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
