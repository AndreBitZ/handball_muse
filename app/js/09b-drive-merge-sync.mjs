// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.127.0";
import { api as api0 } from "./09d-drive-inspeccao.mjs?v=v8.127.0";
import { api as api1 } from "./09e-drive-merge.mjs?v=v8.127.0";
import { api as api2 } from "./09f-drive-derivados.mjs?v=v8.127.0";
import { api as api3 } from "./09g-drive-fragmentos.mjs?v=v8.127.0";
import { api as api4 } from "./09h-drive-sync.mjs?v=v8.127.0";
import { api as api5 } from "./09i-drive-definicoes.mjs?v=v8.127.0";
export const api = registerEntry("09b-drive-merge-sync.mjs", "definicoes", [api0, api1, api2, api3, api4, api5],
  "linkAthletesToRosters mergeCloudDatabase validateDatabaseObject verifyDatabaseChecksum assertCompleteDatabase sha256Hex cloudDatabasePayload derivedKeyOf writeDerivedGames queueDerivedGames flushDerivedGames scheduleDerivedGames resumeDerivedGames fetchDeferredOfficial shellSyncBlock findCloudPathFile resolveRemoteOfficial readFragmentedRemote planFragmentedCloud writeFragmentedCloud assertRemoteUnchanged rotateBackups syncGames syncStoreView syncCloudDatabase scheduleCloudSync uploadGameToCloud cloudAction inspectCloudBaseReadOnly confirmInspectedBase assertSyncSafety currentWriter");
