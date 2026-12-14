import type {
  LocalFontCatalogResult,
  LocalFontDescriptor,
  LocalFontOption,
  NodeDocument,
  PunchFontFace,
  PunchRecord,
  PunchStore,
} from "@punchpress/punch-schema";
import type { MaskSurfaces } from "./appearance/masks/mask-surfaces";
import type { CommentAuthor } from "./collaboration/comments/comment-store";
import type { PointerPoint } from "./collaboration/pointer";
import type { RasterCheckpoints } from "./collaboration/raster-checkpoints";
import type {
  AssetManager,
  PunchAssetStore,
} from "./document/assets/asset-manager";
import type { NodeProjection } from "./document/records/node-projection";
import type { DocumentSaveCheckpoint } from "./document/snapshot";
import type { EditorStore } from "./document/state/store/create-editor-store";
import type {
  EditorViewport,
  NodePatch,
} from "./document/state/store/editor-store-types";
import type { BakedNodeVisual } from "./document/svg-export/export-context";
import type { HistoryManager } from "./history/history-manager";
import type { FontManager } from "./nodes/fonts/font-manager";
import type { GeometryManager } from "./nodes/managers/geometry-manager";
import type { NodeTreeManager } from "./nodes/managers/node-tree-manager";
import type { VectorRenderSurfaceManager } from "./nodes/managers/vector-render-surface-manager";
import type { NodeFrame } from "./nodes/node-capabilities-types";
import type { Bounds, Point } from "./nodes/primitives/geometry-types";
import type { RasterRect, RasterSurfaceResolver } from "./raster/contracts";
import type { PixelSelectionHost } from "./raster/pixel-selection/pixel-selection-host";
import type { PixelSelectionManager } from "./raster/pixel-selection/pixel-selection-manager";
import type { getSelectionProperties } from "./selection/inspection/selection-properties";
import type { RasterStrokeRuntime } from "./tools/brush/raster-stroke-runtime";
import type { PathEditingPreviewState } from "./tools/interaction/path-editing-preview";
import type { Tool } from "./tools/tool";
import type { ContinuousZoomState } from "./viewport/continuous-zoom";
import type {
  ViewportAttachment,
  ViewportViewerLike,
} from "./viewport/viewport-move";

export interface EditorRasterPresentation {
  canvas: HTMLCanvasElement;
  height: number;
  sourceBounds: RasterRect;
  width: number;
  x: number;
  y: number;
}

export interface EditorRasterSurfaceRuntime extends Omit<
  Partial<RasterSurfaceResolver>,
  "createBlankSurface"
> {
  cancelResample?: (targetId: string) => void;
  createBlankSurface?: (input: {
    bounds: RasterRect;
    height: number;
    id: string;
    sourceBounds: RasterRect;
    src?: string;
    width: number;
  }) => ReturnType<NonNullable<RasterSurfaceResolver["createBlankSurface"]>>;
  ensureSurface?: (input: {
    authoritative?: boolean;
    bounds?: RasterRect;
    height: number;
    id: string;
    sourceBounds?: RasterRect;
    src?: string;
    width: number;
  }) => Promise<unknown>;
  getPresentation?: (targetId: string) => EditorRasterPresentation | null;
  shiftSurfaceBounds?: (targetId: string, x: number, y: number) => void;
  subscribe?: (listener: () => void) => () => void;
  subscribePresentation?: (
    targetId: string,
    listener: () => void
  ) => () => void;
}

export interface EditorOptions {
  accent?: string;
  assets?: PunchAssetStore | null;
  commentAuthor?: CommentAuthor;
  fontFaces?: readonly PunchFontFace[];
  initialZoom?: number;
  pixelSelectionHost?: PixelSelectionHost | null;
  rasterSurface?: EditorRasterSurfaceRuntime | null;
}

export interface EditorRasterResizeState {
  phase: "resampling";
  targetHeight: number;
  targetWidth: number;
}

export interface EditorSelectionDragPreview {
  delta?: Point;
  effectiveNodeIdSet?: ReadonlySet<string>;
  nodeIdSet?: ReadonlySet<string>;
  nodeIds?: readonly string[];
  resize?: {
    anchorCanvas?: Point;
    frame?: NodeFrame;
    nodeUpdate?: NodePatch;
    scale?: number;
    selectionFrame?: NodeFrame;
    transformFrame?: NodeFrame;
  } | null;
  rotate?: {
    center?: Point;
    deltaRotation?: number;
  } | null;
}

export interface EditorSelectionColorPreviewState {
  baseValue: string;
  targetFieldKeysByNodeId: Map<string, string[]>;
  value: string;
}

export interface EditorSelectionBoundsCache {
  entries: Map<string, Bounds>;
  fontRevision: number;
  nodes: readonly NodeDocument[];
}

export interface EditorSelectionPropertiesSnapshotCache {
  fontRevision: number;
  nodeIdList: readonly string[];
  nodeIdsKey: string;
  nodes: readonly NodeDocument[];
  snapshot: {
    readonly key: string;
    selectionProperties: ReturnType<typeof getSelectionProperties>;
  };
}

export type EditorLocalFontCatalogLoader =
  () => Promise<LocalFontCatalogResult>;

export type EditorPersistLastUsedFont = (
  font: LocalFontDescriptor | LocalFontOption
) => void;

export interface EditorFields {
  accent: string;
  assets: AssetManager;
  availableFonts: LocalFontOption[];
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  bundledFonts: LocalFontOption[];
  changeListeners: Set<() => void>;
  commentAnchors: { reset(): void };
  commentAuthor: CommentAuthor;
  container: HTMLElement | null;
  continuousZoomState: ContinuousZoomState;
  defaultFont: LocalFontDescriptor;
  dirtyCache: { isDirty: boolean; records: unknown; saved: unknown } | null;
  dirtyStateListeners: Set<() => void>;
  documentHistoryListeners: Set<() => void>;
  editingHistoryMark: string | null;
  fonts: FontManager;
  geometry: GeometryManager;
  getInitialLocalFontCatalog: EditorLocalFontCatalogLoader | null;
  getViewportFitArea: ViewportAttachment["getFitArea"];
  historyManager: HistoryManager<PunchRecord>;
  hostRef: HTMLElement | null;
  interactionPreviewListeners: Set<() => void>;
  interactionPreviewRevision: number;
  isWritingNodes: boolean;
  lastPasteCount: number;
  lastPasteKey: string | null;
  lastUsedFont: LocalFontDescriptor | null;
  localFontCatalogPromise: Promise<unknown> | null;
  maskSurfaces: MaskSurfaces;
  nodeElements: Map<string, HTMLElement>;
  nodeTransformElements: Map<string, HTMLElement>;
  nodeTree: NodeTreeManager;
  onViewportChange: (() => void) | null;
  pathEditingPreviewListeners: Set<() => void>;
  pathEditingPreviewRevision: number;
  pathEditingPreviewState: PathEditingPreviewState | null;
  pendingDocumentFit: boolean;
  pendingViewportFocusFrame: number | null;
  persistLastUsedFont: EditorPersistLastUsedFont | null;
  pixelSelection: PixelSelectionManager;
  pixelSelectionHost: PixelSelectionHost | null;
  placementSurfaceListeners: Set<() => void>;
  pointerListeners: Set<() => void>;
  pointerPoint: PointerPoint | null;
  projectFonts: LocalFontOption[];
  projection: NodeProjection;
  rasterAspectRatioLocks: Map<string, boolean>;
  rasterCheckpoints: RasterCheckpoints;
  rasterResizeOperations: Map<string, symbol>;
  rasterResizeStates: Map<string, EditorRasterResizeState>;
  rasterStrokeRuntime: RasterStrokeRuntime;
  rasterSurface: EditorRasterSurfaceRuntime | null;
  requestLocalFontCatalog: EditorLocalFontCatalogLoader | null;
  savedCheckpoint: DocumentSaveCheckpoint;
  selectionBoundsCache: EditorSelectionBoundsCache | null;
  selectionColorPreviewState: EditorSelectionColorPreviewState | null;
  selectionDragPreviewListeners: Set<() => void>;
  selectionDragPreviewRevision: number;
  selectionDragPreviewState: EditorSelectionDragPreview | null;
  selectionPropertiesSnapshotCache: EditorSelectionPropertiesSnapshotCache | null;
  sessionStore: EditorStore;
  store: PunchStore;
  toolRegistry: Map<string, Tool>;
  unsubscribe: (() => void) | null;
  vectorRenderSurfaces: VectorRenderSurfaceManager;
  viewerRef: ViewportViewerLike | null;
  viewportApplyDepth: number;
  viewportFocusRequest: number;
  viewportGestureActive: boolean;
  viewportHeld: boolean;
  viewportPresentationListeners: Set<() => void>;
  viewportPresentationRevision: number;
  viewportState: EditorViewport;
}

export const shouldNotifyInteractionPreviewForSelectionDragPreview = (
  previousPreview: EditorSelectionDragPreview | null | undefined,
  nextPreview: EditorSelectionDragPreview | null | undefined
) => {
  const previousDelta = previousPreview?.delta;
  const nextDelta = nextPreview?.delta;

  return Boolean(
    previousPreview?.resize ||
    previousPreview?.rotate ||
    nextPreview?.resize ||
    nextPreview?.rotate ||
    previousDelta?.x !== nextDelta?.x ||
    previousDelta?.y !== nextDelta?.y
  );
};
