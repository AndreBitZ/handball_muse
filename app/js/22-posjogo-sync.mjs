// handball_muse entrada pos-jogo: so reexporta os submodulos puros
// 22a-22d e monta HandballPostgameSync na ordem historica (bloco C).
import { POSTGAME_SCHEMA_VERSION, sanitizePostgameVideoUrl, parseHostedVideoUrl, hostedVideoTimestampUrl, VIDEO_MARGIN_CATEGORIES, DEFAULT_VIDEO_MARGINS, normalizeVideoMargins, videoMarginCategory, videoMarginForEvent, eventPartAndSecond, normalizeCalibrationPoints, calibrationSummary, normalizeLocalMp4Reference, VIDEO_FIELD_KEYS, normalizeFieldVersions, normalizeDeletedCalibrationPoints, privacyConfirmationKey, validateVideoOffsets, AUTOMATIC_CLIP_CATEGORIES, normalizeAutomaticClip, normalizeExportRecord, normalizeExportRecords, MY_CLIP_SELECTION_ID, normalizeClipSelection, mergeClipSelections, normalizeClipSelections } from "./22a-posjogo-base.mjs?v=v8.178.0";
import { normalizeLocalAnalysisSettings, normalizeAnalysisEvaluations, normalizeLocalAnalysisRun, normalizeLocalAnalysisRuns, normalizeLocalAnalysisSuggestion, normalizeLocalAnalysisSuggestions, normalizeLocalAnalysis, normalizeAiPocSettings, normalizeAiPocRun, normalizeAiPocRuns, normalizeAiPoc, TRACKING_COURT_ZONES, normalizeTrackingPocSettings, TRACKING_MANUAL_REVIEW_STATUSES, trackingManualTruth, normalizeTrackingPocRun, normalizeTrackingPocRuns, normalizeTrackingPoc } from "./22b-posjogo-analise.mjs?v=v8.178.0";
import { eventVideoWindow, normalizeMarginPatterns, normalizePostgameMetadata, emptyPostgameMetadata, seedPostgameFromGames, applyPostgamePatch, mergePostgameMetadata, scrubPostgameAthlete, applyPostgameDeletions, postgameSummary, postgameSummaryText } from "./22c-posjogo-metadados.mjs?v=v8.178.0";
import { POSTGAME_WRITABLE_KINDS, PRINCIPAL_WRITABLE_KINDS, LIVE_WRITABLE_KINDS, writableKindsForRole, roleWriteScopeText, changedFragmentKeys, META_FORBIDDEN_FIELDS, metaForbiddenDiffs, assessRoleWrite, localEditsBeyondRemote } from "./22d-posjogo-ambito.mjs?v=v8.178.0";
export { POSTGAME_SCHEMA_VERSION, sanitizePostgameVideoUrl, parseHostedVideoUrl, hostedVideoTimestampUrl, VIDEO_MARGIN_CATEGORIES, DEFAULT_VIDEO_MARGINS, normalizeVideoMargins, videoMarginCategory, videoMarginForEvent, eventPartAndSecond, eventVideoWindow, normalizeCalibrationPoints, calibrationSummary, normalizeLocalMp4Reference, VIDEO_FIELD_KEYS, normalizeFieldVersions, normalizeDeletedCalibrationPoints, privacyConfirmationKey, validateVideoOffsets, AUTOMATIC_CLIP_CATEGORIES, normalizeAutomaticClip, normalizeExportRecord, normalizeExportRecords, MY_CLIP_SELECTION_ID, normalizeClipSelection, mergeClipSelections, normalizeClipSelections, normalizeLocalAnalysisSettings, normalizeAnalysisEvaluations, normalizeLocalAnalysisRun, normalizeLocalAnalysisRuns, normalizeLocalAnalysisSuggestion, normalizeLocalAnalysisSuggestions, normalizeLocalAnalysis, normalizeAiPocSettings, normalizeAiPocRun, normalizeAiPocRuns, normalizeAiPoc, TRACKING_COURT_ZONES, normalizeTrackingPocSettings, TRACKING_MANUAL_REVIEW_STATUSES, trackingManualTruth, normalizeTrackingPocRun, normalizeTrackingPocRuns, normalizeTrackingPoc, normalizeMarginPatterns, normalizePostgameMetadata, emptyPostgameMetadata, seedPostgameFromGames, applyPostgamePatch, mergePostgameMetadata, scrubPostgameAthlete, applyPostgameDeletions, postgameSummary, postgameSummaryText, POSTGAME_WRITABLE_KINDS, PRINCIPAL_WRITABLE_KINDS, LIVE_WRITABLE_KINDS, writableKindsForRole, roleWriteScopeText, changedFragmentKeys, META_FORBIDDEN_FIELDS, metaForbiddenDiffs, assessRoleWrite, localEditsBeyondRemote };
export const HandballPostgameSync = Object.freeze({
  sanitizePostgameVideoUrl, parseHostedVideoUrl, hostedVideoTimestampUrl,
  VIDEO_MARGIN_CATEGORIES, DEFAULT_VIDEO_MARGINS, normalizeVideoMargins,
  videoMarginCategory, videoMarginForEvent, eventPartAndSecond, eventVideoWindow,
  normalizeCalibrationPoints, calibrationSummary, normalizeLocalMp4Reference,
  AUTOMATIC_CLIP_CATEGORIES, normalizeAutomaticClip, normalizeMarginPatterns,
  normalizeExportRecord, normalizeExportRecords,
  MY_CLIP_SELECTION_ID, normalizeClipSelection, mergeClipSelections, normalizeClipSelections,
  normalizeLocalAnalysisSettings, normalizeAnalysisEvaluations,
  normalizeLocalAnalysisRun,
  normalizeLocalAnalysisRuns, normalizeLocalAnalysisSuggestion,
  normalizeLocalAnalysisSuggestions, normalizeLocalAnalysis,
  normalizeAiPocSettings, normalizeAiPocRun,
  normalizeAiPocRuns, normalizeAiPoc,
  TRACKING_COURT_ZONES, TRACKING_MANUAL_REVIEW_STATUSES,
  trackingManualTruth, normalizeTrackingPocSettings,
  normalizeTrackingPocRun, normalizeTrackingPocRuns, normalizeTrackingPoc,
  VIDEO_FIELD_KEYS, normalizeFieldVersions, normalizeDeletedCalibrationPoints,
  privacyConfirmationKey, validateVideoOffsets, applyPostgamePatch,
  normalizePostgameMetadata, emptyPostgameMetadata,
  seedPostgameFromGames, mergePostgameMetadata, scrubPostgameAthlete,
  applyPostgameDeletions, POSTGAME_SCHEMA_VERSION, postgameSummary,
  postgameSummaryText, POSTGAME_WRITABLE_KINDS, PRINCIPAL_WRITABLE_KINDS, LIVE_WRITABLE_KINDS, writableKindsForRole, roleWriteScopeText,
  META_FORBIDDEN_FIELDS, metaForbiddenDiffs, changedFragmentKeys, assessRoleWrite, localEditsBeyondRemote
});
