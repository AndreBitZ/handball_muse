// handball_muse entrada drive: regista a API historica a partir de
// 09j/09k, sem implementacao propria (bloco C).
import { registerEntry } from "./contexto.mjs?v=v8.101.0";
import { api as ui } from "./09j-drive-ui-restauro.mjs?v=v8.101.0";
import { api as ligacao } from "./09k-drive-ligacao-ficheiros.mjs?v=v8.101.0";
export const api = registerEntry("09-drive.mjs", "drive", [ui, ligacao],
  "renderDrive renderDeviceSecurity localDatabaseSummary gameInventory purgeCachedDriveId renderPreflight localBackupContent snapshotBeforeRestore validateRestoreStore restoreStore testDriveConnection dryRunDriveSync translateDriveError readDriveConfigFromInputs loadScriptOnce driveAccessToken chooseDriveFolder findAuthorizedDriveFolder driveFetch duplicateDriveError findDriveChild ensureDrivePath driveGamePath findDriveFile findDriveFiles driveFileMetadata uploadDriveFile");
