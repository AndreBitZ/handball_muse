// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.161.0";
import { api as api0 } from "./07a-exportacao.mjs?v=v8.161.0";
import { api as api1 } from "./07b-drive-config.mjs?v=v8.161.0";
import { api as api2 } from "./07c-video-base-cortes.mjs?v=v8.161.0";
import { api as api3 } from "./07d-video-exportacao.mjs?v=v8.161.0";
import { api as api7 } from "./07h-video-consulta.mjs?v=v8.161.0";
import { api as api8 } from "./07i-video-revisao-bind.mjs?v=v8.161.0";
export const api = registerEntry("07-export-drive-config.mjs", "definicoes", [api0, api1, api2, api3, api7, api8],
  "download gameFileBase csvContent csvField sanitizeDerivedValue assertDerivedNoCipa jsonContent CLOUD_SCOPE CLOUD_DATABASE_NAME CLOUD_OFFICIAL_NAME cloudStatus saveCloudConfig validVideoUrl parseVideoOffset videoSecond videoUrlAt videoLinkHtml clipEvents postgameMeta eventWindow automaticClipsPreview generateAutomaticClipsForGame reviewClipsForGame correctAutomaticClip applyMarginPatternsForGame currentExportPlan timestampsManifestForGame downloadTimestamps consultationClipsForGame toggleMySelectionForGame saveNamedSelectionForGame deleteNamedSelectionForGame playConsultationSequence videoSectionHtml sessionSectionHtml renderClipList bindVideoSection sessionCode sessionContent sessionFileName mergeSessionGame deviceRole deviceDisplayName firstConnectionConfirmed invalidateCloudTrust credentialValues assertNoLocalCredentials assertNoLocalCredentialsInText");
