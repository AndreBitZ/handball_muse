// handball_muse entrada de dominio (definicoes, equipas): etapa 4.
// So importa os submodulos pequenos na ordem original e regista a API
// publica historica; implementacao vive nos submodulos, sem globals cruzados.
import { registerModule } from "./contexto.mjs?v=v8.95.0";
import { renderGamesTab, renderTeamsTab, renderPlayersTab, showLazyError, showRenderError } from "./08f-consulta-jogos-equipas.mjs?v=v8.95.0";
import { renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving } from "./08g-navegacao.mjs?v=v8.95.0";
export const api = registerModule("08b-consulta-abas.mjs", { renderGamesTab, renderTeamsTab, renderPlayersTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving, showLazyError, showRenderError }, "definicoes");
export { renderGamesTab, renderTeamsTab, renderPlayersTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving, showLazyError, showRenderError };
