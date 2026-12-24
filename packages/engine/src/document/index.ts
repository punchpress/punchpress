export {
  incrementPerfCounter,
  measurePerf,
  type PerfSpanSample,
  recordPerfSpan,
  setPerfLogConfig,
  setPerfSink,
} from "../perf-hooks";
export {
  PERF_COUNTERS,
  PERF_SPANS,
  type PerfCounterName,
  type PerfSpanLabel,
} from "../perf-labels";
export { ACTIONS, type EditorAction } from "./actions/editor-actions";
export type { AssetManager, PunchAssetStore } from "./assets/asset-manager";
export type { EditorDocumentApi } from "./editor-document-api";
export type { EditorDocumentImagesApi } from "./replace-image/editor-document-images-api";
export type { CutoutImage } from "./replace-image/cutout";
export type { ImageReplacement } from "./replace-image/replacement";
export type { TraceArtwork } from "./vectorize/contour";
export type { EditorDocumentClipboardApi } from "./editor-document-clipboard-api";
export type { EditorDocumentOptionsApi } from "./editor-document-options-api";
export type { EditorDocumentPathCornersApi } from "./editor-document-path-corners-api";
export type { EditorDocumentPathPointsApi } from "./editor-document-path-points-api";
export type { EditorDocumentPathTopologyApi } from "./editor-document-path-topology-api";
export type { EditorDocumentPathsApi } from "./editor-document-paths-api";
export {
  exportArtboardSvg,
  exportDesignDocument,
  type ExportDocument,
  type ExportRegion,
  exportRegionSvg,
  getNodeExportBounds,
  saveDesignDocumentSvg,
} from "./export";
export type {
  ExternalContent,
  ExternalContentHandler,
} from "./external-content/external-content";
export { importSvg } from "./import/svg/import-svg";
export type {
  SvgImportIssue,
  SvgImportOptions,
  SvgImportResult,
} from "./import/svg/svg-import-types";
export {
  isInvalidOptionValue,
  parseOptionValue,
} from "./options/parse-option-value";
export { getOptionSpec } from "./options/selection-options";
export { commitOpenOptionScrub } from "./options/set-option";
export { offsetEditablePathPoints } from "./path/editable-path-actions";
export { setVectorPathComposition } from "./path/path-composition-actions";
export {
  canMakeCompoundPath,
  canReleaseCompoundPath,
  makeCompoundPath,
  releaseCompoundPath,
} from "./path/path-compound-actions";
export {
  canJoinCurves,
  canMergeCurves,
  canSeparateCurves,
  hasMixedCurveStyles,
  joinCurves,
  mergeCurves,
  separateCurves,
} from "./path/path-curve-actions";
export {
  insertComponentNodes,
  recipeToComponentNodes,
} from "./recipe-component-nodes";
export {
  type CommentUiState,
  type EditorStorePatch,
  type EditorStoreState,
  type EditorViewport,
  type FontDescriptorInput,
  INITIAL_COMMENT_UI,
  type NodePatch,
  type RasterCropSession,
  type TextEditingSelection,
} from "./state/store/editor-store-types";
export {
  beginSelectionDragInteractionState,
  beginSelectionRotationInteractionState,
  beginTextPathPositioningInteractionState,
  endSelectionDragInteractionState,
  endSelectionRotationInteractionState,
  endTextPathPositioningInteractionState,
  enterPathEditingInteractionState,
  exitPathEditingInteractionState,
} from "./state/store/interaction-state";
export {
  includesPathPoint,
  isSamePathPoint,
  normalizePathPoint,
  normalizePathPointSelection,
  toPathPointKey,
} from "./state/store/path/path-point-selection";
export {
  buildFolderWorkspaceBundle,
  type BuildFolderWorkspaceOptions,
  type FolderWorkspaceBundle,
  type OpenedFolderContents,
  type OpenedFolderFontFile,
  type OpenedFolderVisualFile,
  type ParsedFolderWorkspaceResult,
  parseFolderWorkspace,
  WORKSPACE_COMMENTS_FILE_NAME,
} from "./svg-document/folder-workspace";
export {
  buildFrameExportBundle,
  type BuildFrameExportBundleOptions,
  type FrameExportBundle,
  type FrameExportEntry,
} from "./svg-document/frame-export-bundle";
export {
  MULTI_FILE_FRAME_GAP,
  type OpenedMultiFileCanvas,
  type OpenedMultiFileItem,
  type ParsedMultiFileCanvasResult,
  parseMultiFileCanvas,
} from "./svg-document/multi-file-open";
export {
  type ExternalVisualEditInfo,
  type FrameOverride,
  isPunchPressSvg,
  type ParsedSvgDocument,
  parseSvgDocument,
  type ParseSvgDocumentOptions,
} from "./svg-document/parse-svg-document";
export {
  createShadowRecoverySnapshot,
  restoreFromShadowRecoverySnapshot,
  type ShadowRecoverySnapshot,
} from "./svg-document/shadow-recovery";
export type { BakedNodeVisual } from "./svg-export/export-context";
export type * from "./options/option-types";
