// handball_muse entrada de dominio (definicoes, equipas): etapa 4.
// So importa os submodulos pequenos na ordem original e regista a API
// publica historica; implementacao vive nos submodulos, sem globals cruzados.
import { registerModule } from "./contexto.mjs?v=v8.94.0";
import { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, fapCompletoDisponivel, garantirFapCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf } from "./08a-equipas-catalogo.mjs?v=v8.94.0";
import { renderSettingsTab, weekendCacheWrite } from "./08c-definicoes.mjs?v=v8.94.0";
import { renderCreateTab } from "./08e-criar-hoje.mjs?v=v8.94.0";
export const api = registerModule("08-tabs-consulta.mjs", { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, fapCompletoDisponivel, garantirFapCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf, renderSettingsTab, renderCreateTab, weekendCacheWrite }, "equipas");
export { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, fapCompletoDisponivel, garantirFapCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf, renderSettingsTab, renderCreateTab, weekendCacheWrite };
