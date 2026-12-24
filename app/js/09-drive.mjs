// handball_muse entrada drive: regista a API historica a partir de
// 09j/09k, sem implementacao propria (bloco C).
import { registerEntry } from "./contexto.mjs?v=v8.115.0";
import { api as ui } from "./09j-drive-ui-restauro.mjs?v=v8.115.0";
import { api as ligacao } from "./09k-drive-ligacao-ficheiros.mjs?v=v8.115.0";
export const api = registerEntry("09-drive.mjs", "drive", [ui, ligacao],
  "renderCloud renderDeviceSecurity localDatabaseSummary gameInventory purgeCachedCloudId renderPreflight localBackupContent snapshotBeforeRestore validateRestoreStore restoreStore testCloudConnection dryRunCloudSync translateCloudError readCloudConfigFromInputs loadScriptOnce cloudAccessToken chooseCloudFolder findAuthorizedCloudFolder cloudFetch duplicateCloudError findCloudChild ensureCloudPath cloudGamePath findCloudFile findCloudFiles cloudFileMetadata uploadCloudFile");
