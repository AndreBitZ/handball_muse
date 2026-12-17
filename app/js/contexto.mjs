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
export const ASSET_VERSION = "v8.24.0";
const LAZY_LOADERS = {
  relatorios: () => import("./05-relatorios-fap.mjs?v=" + ASSET_VERSION),
  leitura: async () => { await import("./14c-fase4-ui.mjs?v=" + ASSET_VERSION); await import("./15b-fase5-ui.mjs?v=" + ASSET_VERSION); },
  treino: () => import("./11-etapa3-treino.mjs?v=" + ASSET_VERSION)
};
export const LAZY_MODULES = Object.freeze(Object.keys(LAZY_LOADERS));
// Devolve null se ja carregado (render sincrono preservado), senao Promise.
export function ensureLazy(names) {
  const missing = names.filter(n => !ctx.lazyLoaded[n]);
  if (!missing.length) return null;
  return Promise.all(missing.map(async n => {
    await LAZY_LOADERS[n]();
    ctx.lazyLoaded[n] = true;
  }));
}
