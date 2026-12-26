// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.125.0";
import { api as api0 } from "./08f-consulta-jogos-equipas.mjs?v=v8.125.0";
import { api as api1 } from "./08g-navegacao.mjs?v=v8.125.0";
export const api = registerEntry("08b-consulta-abas.mjs", "definicoes", [api0, api1],
  "renderGamesTab renderTeamsTab renderPlayersTab renderMaisTab renderTreinoTab abrirRelatorios isLiveLocked normalizeLiveState setTab renderTabs setupTabs redrawPreserving showLazyError showRenderError");
