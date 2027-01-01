// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.175.0";
import { api as api0 } from "./08a-equipas-catalogo.mjs?v=v8.175.0";
import { api as api1 } from "./08c-definicoes.mjs?v=v8.175.0";
import { api as api2 } from "./08e-criar-hoje.mjs?v=v8.175.0";
export const api = registerEntry("08-tabs-consulta.mjs", "equipas", [api0, api1, api2],
  "TABS teamCatalog rosterForTeam uniqueRoster knownGoalkeeper aplicarEquipasAoJogo criarJogoComEquipas officialCompletoDisponivel garantirOfficialCompleto aggregateEvents filterValues filteredGames filterHtml scoreOf renderSettingsTab renderCreateTab renderCoachTab weekendCacheWrite");
