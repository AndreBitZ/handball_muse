// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.100.0";
import { api as api0 } from "./07a-exportacao.mjs?v=v8.100.0";
import { api as api1 } from "./07b-drive-config.mjs?v=v8.100.0";
import { api as api2 } from "./07c-video-base-cortes.mjs?v=v8.100.0";
import { api as api3 } from "./07d-video-exportacao.mjs?v=v8.100.0";
import { api as api4 } from "./07e-video-analise-local.mjs?v=v8.100.0";
import { api as api5 } from "./07f-video-nvidia.mjs?v=v8.100.0";
import { api as api6 } from "./07g-video-tracking.mjs?v=v8.100.0";
import { api as api7 } from "./07h-video-consulta.mjs?v=v8.100.0";
import { api as api8 } from "./07i-video-revisao-bind.mjs?v=v8.100.0";
export const api = registerEntry("07-export-drive-config.mjs", "definicoes", [api0, api1, api2, api3, api4, api5, api6, api7, api8],
  "download gameFileBase csvContent csvField sanitizeDerivedValue assertDerivedNoCipa jsonContent DRIVE_SCOPE DRIVE_DATABASE_NAME DRIVE_FAP_NAME driveStatus saveDriveConfig validVideoUrl parseVideoOffset videoSecond videoUrlAt videoLinkHtml hasLocalVideo localVideoMeta seekLocalVideo playLocalPlaylist stopLocalPlaylist stepLocalPlaylist clipEvents postgameMeta eventWindow automaticClipsPreview generateAutomaticClipsForGame reviewClipsForGame correctAutomaticClip applyMarginPatternsForGame currentExportPlan timestampsManifestForGame downloadTimestamps recordClipSegments exportClipsAction cancelClipExport supportedMp4Mime consultationClipsForGame analyzeLocalMp4ForGame applyLocalAnalysisForGame ignoreLocalAnalysisForGame localAnalysisSectionHtml runNvidiaPocForGame applyNvidiaForGame ignoreNvidiaForGame nvidiaPocSectionHtml runTrackingPocForGame assignTrackingIdentityForGame trackingPocSectionHtml toggleMySelectionForGame saveNamedSelectionForGame deleteNamedSelectionForGame playConsultationSequence videoSectionHtml sessionSectionHtml renderClipList bindVideoSection sessionCode sessionContent sessionFileName mergeSessionGame deviceRole deviceDisplayName firstConnectionConfirmed invalidateDriveTrust credentialValues assertNoLocalCredentials assertNoLocalCredentialsInText");
