export { ACTIONS, type EditorAction } from "./actions/editor-actions";
export type { PunchAssetStore } from "./assets/asset-manager";
export {
  type ExportDocument,
  type ExportRegion,
  exportArtboardSvg,
  exportDesignDocument,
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
export type * from "./options/option-types";
export {
  isInvalidOptionValue,
  parseOptionValue,
} from "./options/parse-option-value";
export { getOptionSpec } from "./options/selection-options";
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
  incrementPerfCounter,
  measurePerf,
  type PerfSpanSample,
  recordPerfSpan,
  setPerfLogConfig,
  setPerfSink,
} from "./perf/perf-hooks";
export {
  PERF_COUNTERS,
  PERF_SPANS,
  type PerfCounterName,
  type PerfSpanLabel,
} from "./perf/perf-labels";
export {
  insertComponentNodes,
  recipeToComponentNodes,
} from "./recipe-component-nodes";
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
  type ParseSvgDocumentOptions,
  parseSvgDocument,
} from "./svg-document/parse-svg-document";
export {
  createShadowRecoverySnapshot,
  restoreFromShadowRecoverySnapshot,
  type ShadowRecoverySnapshot,
} from "./svg-document/shadow-recovery";
export type { BakedNodeVisual } from "./svg-export/export-context";
