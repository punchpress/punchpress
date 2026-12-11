// biome-ignore lint/performance/noBarrelFile: package root public API

export type {
  AppearanceDocument,
  FillLayerDocument,
  GradientStopDocument,
  LinearGradientPaintDocument,
  PaintDocument,
  StrokeLayerDocument,
} from "./appearance-schema";
export {
  appearanceSchema,
  colorSchema,
  fillLayerSchema,
  gradientStopSchema,
  linearGradientPaintSchema,
  MAX_APPEARANCE_LAYERS,
  MAX_GRADIENT_STOPS,
  paintSchema,
  STROKE_ALIGN_VALUES,
  strokeLayerSchema,
} from "./appearance-schema";
export type { ClipboardContent } from "./clipboard";
export type {
  DropShadowDocument,
  EffectDocument,
} from "./effects-schema";
export {
  dropShadowSchema,
  extrudeSchema,
  effectSchema,
  effectsSchema,
  MAX_EFFECTS,
} from "./effects-schema";
export {
  clipboardContentSchema,
  PUNCH_CLIPBOARD_HTML_ATTRIBUTE,
  PUNCH_CLIPBOARD_MIME_TYPE,
  parseClipboardContent,
  serializeClipboardContent,
} from "./clipboard";
export type { ParsedColor } from "./color";
export { formatColor, isCanonicalColor, parseColor, toRgb } from "./color";
export {
  decodeBase64,
  decodeDataUrl,
  detectStandaloneFontExtension,
  encodeBase64,
  encodeDataUrl,
  formatAssetRelativePath,
  formatFontRelativePath,
  getMimeTypeForRasterPath,
  getRasterExtension,
  sha256Hex,
} from "./asset-hash";
export {
  DEFAULT_DOCUMENT_BASE_NAME,
  LEGACY_DOCUMENT_VERSION,
  PUNCH_PASTEBOARD_FILE_NAME,
  PUNCH_PNG_EXTENSION,
  PUNCH_PNG_MIME_TYPE,
  PUNCH_SVG_COMMENT,
  PUNCH_SVG_EXTENSION,
  PUNCH_SVG_FORMAT_VERSION,
  PUNCH_SVG_MIME_TYPE,
  PUNCH_SVG_NAMESPACE,
  PUNCH_WORKSPACE_FILE_NAME,
  PUNCH_WORKSPACE_SCHEMA,
  ROOT_PARENT_ID,
} from "./constants";
export { getMissingDocumentFonts } from "./document-fonts";
export {
  DocumentParseError,
  DocumentValidationError,
  MissingDocumentFontsError,
  UnsupportedDocumentVersionError,
} from "./errors";
export { parseDesignDocument } from "./load";
export type {
  FontFaceInput,
  LocalFontCatalogResult,
  LocalFontCatalogState,
  LocalFontDescriptor,
  LocalFontOption,
} from "./local-fonts";
export {
  areLocalFontsEqual,
  createFontFaceDescriptor,
  createLocalFontDescriptor,
  createLocalFontOption,
  DEFAULT_LOCAL_FONT,
  getLocalFontId,
  getLocalFontLabel,
  getLocalFontSearchText,
} from "./local-fonts";
export { migrateDocument } from "./migrate";
export { upgradeNodeAppearance1_8 } from "./migrate-appearance";
export {
  createRasterAssetId,
  normalizeNodeForSchema,
  normalizeNodesForSchema,
} from "./normalize";
export type { PunchRecord, PunchStore } from "./create-punch-schema";
export {
  createPunchSchema,
  createPunchStore,
  punchSchema,
} from "./create-punch-schema";
export type {
  FontFaceKey,
  PunchFontFace,
  PunchFontFaceSource,
} from "./font-faces";
export {
  findFontFace,
  getFontFaceKey,
  getFontFaceKeyId,
} from "./font-faces";
export type { PunchFile, PunchSnapshot } from "./file-format";
export {
  createPunchFileFromNodes,
  createSnapshotFromNodes,
  getSnapshotNodes,
  PUNCH_FILE_FORMAT_VERSION,
  parsePunchFile,
  serializePunchFile,
} from "./file-format";
export { convertLegacyNodes, toAssetRecordId } from "./legacy-document";
export { getOrderedNodes } from "./node-order";
export type { AssetRecord } from "./records/asset-record";
export { AssetRecordType } from "./records/asset-record";
export type {
  CommentAnchor,
  CommentRecord,
  CommentThreadRecord,
  CommentWork,
} from "./records/comment-records";
export {
  COMMENTS_LANE,
  CommentRecordType,
  CommentThreadRecordType,
} from "./records/comment-records";
export type { DocumentRecord } from "./records/document-record";
export {
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
} from "./records/document-record";
export type { InstancePresenceRecord } from "./records/instance-presence-record";
export { InstancePresenceRecordType } from "./records/instance-presence-record";
export type { NodeRecord } from "./records/node-record";
export { NodeRecordType } from "./records/node-record";
export type { PageRecord } from "./records/page-record";
export { DEFAULT_PAGE_ID, PageRecordType } from "./records/page-record";
export { findRecordIssues } from "./records/validate-records";
export type {
  HydratedPunchNodeResult,
  HydrateNodeAttributesOptions,
  PunchSvgNodeAttributes,
  SerializeNodeAttributesOptions,
} from "./svg-node-attributes";
export {
  computeNodeSourceHash,
  computePunchHash,
  hydrateNodeFromPunchAttributes,
  serializeNodeToPunchAttributes,
} from "./svg-node-attributes";
export type {
  WorkspaceFrameEntry,
  WorkspaceManifest,
} from "./workspace-manifest";
export {
  parseWorkspaceManifest,
  serializeWorkspaceManifest,
  slugifyFrameFileName,
  workspaceFrameEntrySchema,
  workspaceManifestSchema,
} from "./workspace-manifest";
export type {
  ArtboardNodeDocument,
  DesignDocument,
  DocumentAsset,
  EmptyNodeDocument,
  GroupNodeDocument,
  ImageMimeTypeDocument,
  ImageNodeDocument,
  LocalFontDocument,
  NodeDocument,
  PathNodeDocument,
  RasterAssetDocument,
  ShapeKindDocument,
  ShapeNodeDocument,
  TextNodeDocument,
  TransformDocument,
  VectorNodeDocument,
  VectorStrokeLineCapDocument,
  VectorStrokeLineJoinDocument,
  WarpDocument,
} from "./schema";
export {
  artboardNodeSchema,
  designDocumentSchema,
  documentAssetSchema,
  emptyNodeSchema,
  groupNodeSchema,
  imageMimeTypeSchema,
  imageNodeSchema,
  localFontSchema,
  nodeSchema,
  pathNodeSchema,
  rasterAssetSchema,
  shapeKindSchema,
  shapeNodeSchema,
  textNodeSchema,
  transformSchema,
  vectorNodeSchema,
  vectorStrokeLineCapSchema,
  vectorStrokeLineJoinSchema,
  warpSchema,
} from "./schema";
export type {
  LayerMaskDocument,
  VectorMaskDocument,
} from "./mask-schema";
export { createMaskAssetRecord, withoutMaskSrc } from "./mask-assets";
export {
  getNodeAssetIds,
  layerMaskSchema,
  MAX_MASK_FEATHER,
  vectorMaskSchema,
} from "./mask-schema";
export type {
  VectorContourDocument,
  VectorFillRuleDocument,
  VectorHandleDocument,
  VectorPointTypeDocument,
  VectorSegmentDocument,
} from "./vector-contour-schema";
export {
  vectorContourSchema,
  vectorFillRuleSchema,
  vectorHandleSchema,
  vectorPointTypeSchema,
  vectorSegmentSchema,
} from "./vector-contour-schema";
export { canonicalizeTreeOrder, findParentCycleIds } from "./tree-order";
export {
  DEFAULT_VECTOR_STROKE_LINE_CAP,
  DEFAULT_VECTOR_STROKE_LINE_JOIN,
  DEFAULT_VECTOR_STROKE_MITER_LIMIT,
  VECTOR_STROKE_LINE_CAP_VALUES,
  VECTOR_STROKE_LINE_JOIN_VALUES,
} from "./vector-stroke-style";
