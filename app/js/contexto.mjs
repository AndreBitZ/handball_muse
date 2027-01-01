import { HandballCentralState } from "./00c-estado-central.mjs?v=v8.169.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.169.0";

const centralState = HandballCentralState.createCentralState();
const renderScheduler = HandballCentralState.createRenderScheduler({
  getVisibleView: () => centralState.getState().navigation.currentTab
});
const ACTIONS = HandballCentralState.ACTION_TYPES;
const EFFECTS = HandballCentralState.ACTION_EFFECTS;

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

const cloneDomainValue = value => {
  if (value == null) return value;
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

// Guarda de efeitos: escrita fora do ambito declarado e recusada e
// reposta (dominios nao permitidos clonados antes da mutacao).
function effectGuardStart(target,type,prefix,backup=true){
  const effect=EFFECTS[type];
  if(!effect) throw new Error("Accao sem contrato de efeitos: "+type);
  const scopes=effect.escreve.filter(x=>x.startsWith(prefix+"."))
    .map(x=>x.slice(prefix.length+1));
  if(scopes.includes("*")) return null;
  const denied=new Set(scopes.filter(x=>x.startsWith("!")).map(x=>x.slice(1)));
  const allowed=new Set(scopes.filter(x=>!x.startsWith("!")));
  const keys=new Set([...Object.keys(target),...denied]);
  const guard={allowed,denied,before:new Map(),backup:{}};
  for(const key of keys){
    if(denied.size ? !denied.has(key) : allowed.has(key)) continue;
    const present=Object.prototype.hasOwnProperty.call(target,key);
    const text=present?JSON.stringify(target[key]):null;
    guard.before.set(key,text===undefined?"undefined":text);
    if(backup&&present) guard.backup[key]=text;
  }
  return guard;
}
function effectGuardCheck(guard,target,type){
  if(!guard) return;
  const changed=[];
  const keys=new Set([...guard.before.keys(),...Object.keys(target)]);
  for(const key of keys){
    if(guard.denied.size ? !guard.denied.has(key) : guard.allowed.has(key))
      continue;
    const present=Object.prototype.hasOwnProperty.call(target,key);
    const text=present?JSON.stringify(target[key]):null;
    if((text===undefined?"undefined":text)!==
        (guard.before.has(key)?guard.before.get(key):null))
      changed.push(key);
  }
  if(!changed.length) return;
  for(const key of changed){
    if(Object.prototype.hasOwnProperty.call(guard.backup,key))
      target[key]=guard.backup[key]===undefined?undefined:JSON.parse(guard.backup[key]);
    else if(Object.keys(guard.backup).length||!guard.before.has(key)||guard.before.get(key)===null)
      delete target[key];
  }
  const error=new Error("Contrato de efeitos recusou "+type+
    ": escrita fora de ambito em "+changed.join(", "));
  /** @type {any} */(error).effectViolation=changed;
  throw error;
}
export function mutateGame(type, mutator, options = {}) {
  const game = options.game || centralState.getState().domain.game;
  if (!game || typeof game !== "object")
    throw new Error("Mutacao central sem jogo");
  if (typeof mutator !== "function")
    throw new Error("Mutacao central sem mutator");
  const snapshot = options.snapshot === false ? null : cloneDomainValue(game);
  const signatureBefore = typeof options.signature === "function"
    ? options.signature(game) : null;
  const guard = effectGuardStart(game,type,"game",!snapshot);
  let result;
  try {
    result = mutator(game);
    effectGuardCheck(guard,game,type);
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
// nao bloqueiam uma mutacao alheia: so erros NOVOS recusam e repõem.
function storeMutationReport(store, options) {
  const focus = typeof options.focus === "function"
    ? options.focus(store) : (options.focus || {});
  return options.validate === "athlete"
    ? HandballContracts.validateAthleteMutation(store, focus.athleteKey)
    : options.validate === "postgame"
      ? HandballContracts.validatePostgameMutation(store, focus.postgameGameId)
    : options.validate === "playbook"
      ? HandballContracts.validatePlaybookMutation(store)
    : options.validate === "recuperacao"
      ? HandballContracts.validateRecoveryMutation(store)
    : options.validate === "coachOs"
      ? HandballContracts.validateCoachOsMutation(store)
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
const LIVE_FORBIDDEN_ACTIONS=new Set([ACTIONS.DATABASE_UPDATED,ACTIONS.GESTAO_UPDATED,ACTIONS.PLAYBOOK_UPDATED,ACTIONS.RECOVERY_UPDATED,ACTIONS.COACH_OS_UPDATED,ACTIONS.TRAINING_UPDATED,ACTIONS.TRAINING_REMOVED,ACTIONS.TEAM_UPDATED,ACTIONS.ATHLETE_REMOVED,ACTIONS.POSTGAME_UPDATED]);
export function mutateStore(type, mutator, options = {}) {
  const role=String(ctx.driveConfig?.deviceRole||"").toLowerCase();
  if(role==="live"&&LIVE_FORBIDDEN_ACTIONS.has(type))
    throw new Error("iPad Ao vivo/consulta: gestão, base de dados e pós-jogo fazem-se no Mac Principal. Nada foi alterado.");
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
  const guard = effectGuardStart(store,type,"store",!!keys);
  const errorsBefore = new Set(
    storeMutationReport(store, options).errors);
  let result;
  try {
    result = mutator(store);
    effectGuardCheck(guard,store,type);
    if (result === false) {
      if (snapshot) restoreObjectInPlace(store, snapshot, keys);
      return false;
    }
    if (type === ACTIONS.STORE_SYNC_MERGED)
      HandballContracts.migrateStore(store);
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
export function replaceStore(type, nextStore, options = {}) {
  if (!nextStore || typeof nextStore !== "object")
    throw new Error("Substituicao central sem store");
  const current = centralState.getState().domain.store;
  const errorsBefore = current && typeof current === "object"
    ? new Set(storeMutationReport(current, options).errors) : new Set();
  HandballContracts.migrateStore(nextStore);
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

/** @type {any} */
export const ctx = {
  modules: {},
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
  actionEffects: EFFECTS,
  getCentralState,
  subscribeCentral,
  registerViewRenderer,
  requestRender,
  flushVisibleRender,
  renderScheduler
};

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
const MODULE_DOMAINS = {
  "02-store-migracao.mjs": "nucleo", "03-live-core.mjs": "ao-vivo",
  "05-relatorios-fap.mjs": "equipas", "06-live-render.mjs": "ao-vivo",
  "00e-adaptadores.mjs": "adaptadores", "09-drive.mjs": "drive",
  "10-main-boot.mjs": "nucleo", "11-etapa3-treino.mjs": "equipas",
  "11b-etapa3-voz.mjs": "ao-vivo", "14c-fase4-ui.mjs": "ao-vivo",
  "17b-pacote-ui.mjs": "equipas",
  "21-bloqueio-local.mjs": "definicoes", "23-onboarding-google.mjs": "definicoes",
  "24-cortes-automaticos.mjs": "video", "25-revisao-cortes.mjs": "video",
  "26-exportacao-cortes.mjs": "video", "27-consulta-cortes.mjs": "video",
  "31-video-abas-nvidia.mjs": "video"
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
/** @returns {any} */
export function moduleApi(name) {
  const ref = apiIndex.get(name);
  return ref ? ctx.domains[ref.domain][ref.module][name] : undefined;
}
/** @returns {any} */
export function callModule(name, ...args) {
  const fn = moduleApi(name);
  if (typeof fn !== "function") throw new Error("Modulo nao carregado: " + name);
  return fn(...args);
}
/** @returns {any} */
export function tryCallModule(name, fallback, ...args) {
  try {
    const fn = moduleApi(name);
    return typeof fn === "function" ? fn(...args) : fallback;
  } catch (e) { return fallback; }
}
export function registerEntry(name, domain, apis, names) {
  const all = Object.assign({}, ...apis);
  const api = {};
  for (const key of String(names).split(/\s+/).filter(Boolean)) {
    if (!(key in all)) throw new Error("Entrada " + name + " sem API " + key);
    api[key] = all[key];
  }
  return registerModule(name, api, domain);
}
