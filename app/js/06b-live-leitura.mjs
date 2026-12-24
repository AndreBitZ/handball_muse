// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.119.0";
import { api as api0 } from "./06c-live-resumo.mjs?v=v8.119.0";
import { api as api1 } from "./06d-live-individual.mjs?v=v8.119.0";
import { api as api2 } from "./06e-live-eventos.mjs?v=v8.119.0";
import { api as api3 } from "./06f-live-mapas-plusminus.mjs?v=v8.119.0";
import { api as api4 } from "./06g-live-render.mjs?v=v8.119.0";
export const api = registerEntry("06b-live-leitura.mjs", "ao-vivo", [api0, api1, api2, api3, api4],
  "renderSummary efficacyRows renderEfficacy renderBlocks renderScorers grIndividual renderGrGeneral grForShot grAggregate setLiveView renderLiveReplay renderIndex playerStats renderIndividual renderLiveMaps renderPlusMinus plusMinusHtml renderEvents openEventEditor renderTimeline renderAlerts renderTargets renderDefSystems renderIntervalo render renderLivePanel renderLiveHeader renderTestRepair testePrecisaReparacao proximoJogoFimSemana wizardAdvance setWakeLock renderClockPartButtons renderWizardButton");
