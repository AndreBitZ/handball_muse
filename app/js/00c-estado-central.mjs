// @ts-check
// handball_muse modulo 00c-estado-central.mjs
// Arquitectura etapa 3: fonte unica de verdade para as fatias nucleares
// (dominio, navegacao e sessao), alteradas por accoes nomeadas. Modulo
// puro: sem DOM, storage, rede ou interface. Etapas A/B: mutacoes internas
// de eventos/planteis/campo/minutos e restantes (relogio/ciclo, store,
// atletas, sync/migracao/reconciliacao/importacao e pos-jogo) entram por
// accoes nomeadas;
// o reducer guarda revisao e metadados, nunca payloads. A transaccao e
// validacao/rollback vivem na camada de contexto. Credenciais fora.

export const CENTRAL_ACTION_TYPES = Object.freeze({
  STORE_REPLACED: "domain/store-replaced",
  GAME_SELECTED: "domain/game-selected",
  EVENT_ADDED: "domain/event-added",
  EVENT_UPDATED: "domain/event-updated",
  EVENT_REMOVED: "domain/event-removed",
  EVENTS_REORDERED: "domain/events-reordered",
  ROSTER_REPLACED: "domain/roster-replaced",
  COURT_CHANGED: "domain/court-changed",
  MINUTES_TICKED: "domain/minutes-ticked",
  LINEUP_STINTS_CHANGED: "domain/lineup-stints-changed",
  GAME_PATCHED: "domain/game-patched",
  CLOCK_CHANGED: "domain/clock-changed",
  GAME_LIFECYCLE_CHANGED: "domain/game-lifecycle-changed",
  GAME_ADDED: "domain/game-added",
  GAME_REMOVED: "domain/game-removed",
  STORE_ADOPTED: "domain/store-adopted",
  STORE_MIGRATED: "domain/store-migrated",
  STORE_SYNC_MERGED: "domain/store-sync-merged",
  STORE_IMPORTED: "domain/store-imported",
  STORE_RESTORED: "domain/store-restored",
  ATHLETE_UPDATED: "domain/athlete-updated",
  ATHLETE_REMOVED: "domain/athlete-removed",
  RECONCILIATION_APPLIED: "domain/reconciliation-applied",
  RECONCILIATION_UNDONE: "domain/reconciliation-undone",
  POSTGAME_UPDATED: "domain/postgame-updated",
  POSTGAME_MERGED: "domain/postgame-merged",
  TRAINING_UPDATED: "domain/training-updated",
  TRAINING_REMOVED: "domain/training-removed",
  PREFERENCES_UPDATED: "domain/preferences-updated",
  PLAYBOOK_UPDATED: "domain/playbook-updated",
  RECOVERY_UPDATED: "domain/recovery-updated",
  COACH_OS_UPDATED: "domain/coach-os-updated",
  GESTAO_UPDATED: "domain/gestao-updated",
  DATABASE_UPDATED: "domain/database-updated",
  STORE_PERSISTED: "domain/store-persisted",
  TEAM_UPDATED: "domain/team-updated",
  TAB_CHANGED: "navigation/tab-changed",
  LIVE_VIEW_CHANGED: "navigation/live-view-changed",
  GAME_OPENED: "navigation/game-opened",
  PENDING_RESULT_CHANGED: "session/pending-result-changed",
  WIZARD_CHANGED: "session/wizard-changed",
  PENDING_SHOT_CHANGED: "session/pending-shot-changed",
  INDIVIDUAL_SELECTION_CHANGED: "session/individual-selection-changed",
  TIMELINE_FILTER_CHANGED: "session/timeline-filter-changed",
  TRAINING_DRAFT_CHANGED: "session/training-draft-changed",
  VOICE_PENDING_CHANGED: "session/voice-pending-changed"
});

const KNOWN_ACTIONS = new Set(Object.values(CENTRAL_ACTION_TYPES));
const MAX_ACTION_HISTORY = 100;

function initialSlices(initial = {}) {
  const domain = initial.domain || {};
  const navigation = initial.navigation || {};
  const session = initial.session || {};
  return {
    domain: {
      store: domain.store ?? null,
      game: domain.game ?? null,
      revision: Number(domain.revision) || 0,
      lastMutation: domain.lastMutation ?? null
    },
    navigation: {
      currentTab: navigation.currentTab || "inicio",
      liveView: navigation.liveView || "recolha",
      selectedGameId: navigation.selectedGameId ?? null
    },
    session: {
      pendingResult: session.pendingResult ?? null,
      wizard: session.wizard ?? null,
      pendingShot: session.pendingShot ?? null,
      indSel: session.indSel ?? null,
      tlFilter: session.tlFilter || "Todos",
      trainingDraft: session.trainingDraft ?? null,
      voicePending: session.voicePending ?? null
    }
  };
}

function reduce(state, action) {
  const p = action.payload || {};
  switch (action.type) {
    case CENTRAL_ACTION_TYPES.STORE_REPLACED:
    case CENTRAL_ACTION_TYPES.STORE_ADOPTED:
    case CENTRAL_ACTION_TYPES.STORE_IMPORTED:
    case CENTRAL_ACTION_TYPES.STORE_RESTORED:
      // A mesma accao serve transaccao no lugar (sem payload) e
      // substituicao da referencia (com payload): sem payload nunca
      // anula a store central.
      return { ...state, domain: { ...state.domain,
        store: Object.prototype.hasOwnProperty.call(p,"store")
          ? (p.store ?? null) : state.domain.store,
        revision: state.domain.revision + 1,
        lastMutation: Object.freeze({ type: action.type, gameId: null,
          eventId: null, team: null,
          events: Number.isFinite(Number(p.events)) ? Number(p.events) : null,
          games: Number.isFinite(Number(p.games)) ? Number(p.games) : null,
          athletes: Number.isFinite(Number(p.athletes)) ? Number(p.athletes) : null }) } };
    case CENTRAL_ACTION_TYPES.GAME_SELECTED:
      return { ...state, domain: { ...state.domain, game: p.game ?? null } };
    case CENTRAL_ACTION_TYPES.EVENT_ADDED:
    case CENTRAL_ACTION_TYPES.EVENT_UPDATED:
    case CENTRAL_ACTION_TYPES.EVENT_REMOVED:
    case CENTRAL_ACTION_TYPES.EVENTS_REORDERED:
    case CENTRAL_ACTION_TYPES.ROSTER_REPLACED:
    case CENTRAL_ACTION_TYPES.COURT_CHANGED:
    case CENTRAL_ACTION_TYPES.MINUTES_TICKED:
    case CENTRAL_ACTION_TYPES.LINEUP_STINTS_CHANGED:
    case CENTRAL_ACTION_TYPES.GAME_PATCHED:
    case CENTRAL_ACTION_TYPES.CLOCK_CHANGED:
    case CENTRAL_ACTION_TYPES.GAME_LIFECYCLE_CHANGED:
    case CENTRAL_ACTION_TYPES.GAME_ADDED:
    case CENTRAL_ACTION_TYPES.GAME_REMOVED:
    case CENTRAL_ACTION_TYPES.STORE_MIGRATED:
    case CENTRAL_ACTION_TYPES.STORE_SYNC_MERGED:
    case CENTRAL_ACTION_TYPES.ATHLETE_UPDATED:
    case CENTRAL_ACTION_TYPES.ATHLETE_REMOVED:
    case CENTRAL_ACTION_TYPES.RECONCILIATION_APPLIED:
    case CENTRAL_ACTION_TYPES.RECONCILIATION_UNDONE:
    case CENTRAL_ACTION_TYPES.POSTGAME_UPDATED:
    case CENTRAL_ACTION_TYPES.POSTGAME_MERGED:
    case CENTRAL_ACTION_TYPES.TRAINING_UPDATED:
    case CENTRAL_ACTION_TYPES.TRAINING_REMOVED:
    case CENTRAL_ACTION_TYPES.PREFERENCES_UPDATED:
    case CENTRAL_ACTION_TYPES.PLAYBOOK_UPDATED:
    case CENTRAL_ACTION_TYPES.RECOVERY_UPDATED:
    case CENTRAL_ACTION_TYPES.COACH_OS_UPDATED:
    case CENTRAL_ACTION_TYPES.GESTAO_UPDATED:
    case CENTRAL_ACTION_TYPES.DATABASE_UPDATED:
    case CENTRAL_ACTION_TYPES.STORE_PERSISTED:
    case CENTRAL_ACTION_TYPES.TEAM_UPDATED:
      return { ...state, domain: { ...state.domain,
        revision: state.domain.revision + 1,
        lastMutation: Object.freeze({
          type: action.type,
          gameId: p.gameId ?? null,
          eventId: p.eventId ?? null,
          team: p.team ?? null,
          events: Number.isFinite(Number(p.events)) ? Number(p.events) : null,
          games: Number.isFinite(Number(p.games)) ? Number(p.games) : null,
          athletes: Number.isFinite(Number(p.athletes)) ? Number(p.athletes) : null
        }) } };
    case CENTRAL_ACTION_TYPES.TAB_CHANGED:
      return { ...state, navigation: { ...state.navigation, currentTab: p.tab } };
    case CENTRAL_ACTION_TYPES.LIVE_VIEW_CHANGED:
      return { ...state, navigation: { ...state.navigation, liveView: p.view } };
    case CENTRAL_ACTION_TYPES.GAME_OPENED:
      return { ...state, navigation: { ...state.navigation, selectedGameId: p.gameId ?? null } };
    case CENTRAL_ACTION_TYPES.PENDING_RESULT_CHANGED:
      return { ...state, session: { ...state.session, pendingResult: p.value ?? null } };
    case CENTRAL_ACTION_TYPES.WIZARD_CHANGED:
      return { ...state, session: { ...state.session, wizard: p.value ?? null } };
    case CENTRAL_ACTION_TYPES.PENDING_SHOT_CHANGED:
      return { ...state, session: { ...state.session, pendingShot: p.value ?? null } };
    case CENTRAL_ACTION_TYPES.INDIVIDUAL_SELECTION_CHANGED:
      return { ...state, session: { ...state.session, indSel: p.value ?? null } };
    case CENTRAL_ACTION_TYPES.TIMELINE_FILTER_CHANGED:
      return { ...state, session: { ...state.session, tlFilter: p.value || "Todos" } };
    case CENTRAL_ACTION_TYPES.TRAINING_DRAFT_CHANGED:
      return { ...state, session: { ...state.session, trainingDraft: p.value ?? null } };
    case CENTRAL_ACTION_TYPES.VOICE_PENDING_CHANGED:
      return { ...state, session: { ...state.session, voicePending: p.value ?? null } };
    default:
      return state;
  }
}

export function createCentralState(initial) {
  let state = initialSlices(initial);
  let sequence = 0;
  const listeners = new Set();
  const history = [];

  function getState() { return state; }

  function dispatch(action) {
    if (!action || typeof action.type !== "string" || !KNOWN_ACTIONS.has(action.type))
      throw new Error("Accao central desconhecida: " + String(action && action.type));
    const previous = state;
    state = reduce(state, action);
    sequence += 1;
    // Historico so com metadados: nunca payloads (dados, credenciais).
    history.push(Object.freeze({ sequence, type: action.type }));
    if (history.length > MAX_ACTION_HISTORY) history.shift();
    const event = Object.freeze({ action: Object.freeze({ type: action.type }), previous, state, sequence });
    for (const listener of [...listeners]) listener(event);
    return state;
  }

  function subscribe(listener) {
    if (typeof listener !== "function") throw new Error("Subscritor central invalido");
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return Object.freeze({
    getState,
    dispatch,
    subscribe,
    actionHistory: () => [...history]
  });
}

// Render so da vista visivel: vistas escondidas ficam marcadas sujas e
// constroem uma unica vez quando passam a visiveis (flushVisible).
// Sincrono de proposito: o registo ao vivo nao pode esperar por frames.
export function createRenderScheduler({ getVisibleView }) {
  if (typeof getVisibleView !== "function")
    throw new Error("Render scheduler sem getVisibleView");
  const renderers = new Map();
  const dirty = new Set();
  let rendering = null;

  function register(view, renderer) {
    if (!view || typeof renderer !== "function")
      throw new Error("Renderer de vista invalido: " + String(view));
    renderers.set(view, renderer);
    return () => { if (renderers.get(view) === renderer) renderers.delete(view); };
  }

  function request(view, ...args) {
    if (view !== getVisibleView()) {
      dirty.add(view);
      return false;
    }
    const renderer = renderers.get(view);
    if (!renderer) { dirty.add(view); return false; }
    dirty.delete(view);
    if (rendering === view) return true; // reentrada: ja esta a construir
    rendering = view;
    try { renderer(...args); }
    finally { rendering = null; }
    return true;
  }

  function flushVisible(...args) {
    const view = getVisibleView();
    if (!dirty.has(view)) return false;
    return request(view, ...args);
  }

  return Object.freeze({
    register,
    request,
    flushVisible,
    markDirty: view => { dirty.add(view); },
    isDirty: view => dirty.has(view),
    dirtyViews: () => [...dirty],
    clearDirty: view => { dirty.delete(view); }
  });
}

export const HandballCentralState = Object.freeze({
  ACTION_TYPES: CENTRAL_ACTION_TYPES,
  createCentralState,
  createRenderScheduler
});
