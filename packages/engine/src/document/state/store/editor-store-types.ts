import type {
  ClipboardContent,
  LocalFontCatalogState,
  LocalFontDescriptor,
  LocalFontOption,
  NodeDocument,
  ShapeKindDocument,
  TransformDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { MaskTarget } from "../../../appearance/masks/mask-target";
import type { CommentUiState } from "../../../collaboration/comments/comment-ui-state";
import type { PathEditingPointRef } from "../../../nodes/node-capabilities-types";
import type { Point } from "../../../nodes/primitives/geometry-types";
import type { RasterStrokeSettings } from "../../../raster/contracts";
import type { SnapGuide } from "../../../selection/snapping/snap-match";
import type { SelectionToolSettings } from "../../../tools/selection/selection-tool-settings";

export type { SnapGuide } from "../../../selection/snapping/snap-match";

export interface EditorViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface TextEditingSelection {
  end: number;
  start: number;
}

export interface RasterCropSession {
  nodeId: string;
  rect: {
    height: number;
    width: number;
    x: number;
    y: number;
  };
}

export type NodePatch = {
  [key: string]: unknown;
  contours?: readonly VectorContourDocument[];
  transform?: Partial<TransformDocument>;
};

export type NodeUpdater =
  | NodePatch
  | ((node: NodeDocument) => NodeDocument | NodePatch | null | undefined);

export interface AddNodeOptions {
  activatePointer?: boolean;
  patch?: NodePatch & {
    name?: string;
    path?: NodePatch;
  };
  selectionNodeId?: string;
}

export type FontDescriptorInput =
  | LocalFontDescriptor
  | LocalFontOption
  | Partial<LocalFontDescriptor>
  | null
  | undefined;

export type ClipboardContentInput =
  | Pick<ClipboardContent, "nodes" | "rootNodeIds">
  | null
  | undefined;

export interface EditorStoreState {
  activeLayerId: string | null;
  activeTool: string;
  brushPresetId: string;
  brushResizeAnchor: Point | null;
  brushSettings: RasterStrokeSettings;
  comments: CommentUiState;
  editingNodeId: string | null;
  editingOriginalText: string;
  editingSelection: TextEditingSelection;
  editingText: string;
  eraserPresetId: string;
  eraserSettings: RasterStrokeSettings;
  focusedGroupId: string | null;
  fontCatalogError: string;
  fontCatalogState: LocalFontCatalogState;
  fontRevision: number;
  hoveredNodeId: string | null;
  isFocused: boolean;
  isHoveringSuppressed: boolean;
  isPixelSelectionGestureActive: boolean;
  isSelectionDragging: boolean;
  isSelectionRotating: boolean;
  isTextPathPositioning: boolean;
  maskTarget: MaskTarget | null;
  maskView: string | null;
  nextShapeKind: ShapeKindDocument;
  nodes: NodeDocument[];
  pathEditingNodeId: string | null;
  pathEditingPoint: PathEditingPointRef | null;
  pathEditingPoints: PathEditingPointRef[];
  penDirectSelectionModifierPressed: boolean;
  penPointTypeToggleModifierPressed: boolean;
  rasterCropSession: RasterCropSession | null;
  selectedNodeIds: string[];
  selectionToolSettings: SelectionToolSettings;
  snapGuides: SnapGuide[];
  snappingEnabled: boolean;
  spacePressed: boolean;
  viewport: EditorViewport;
}

export type EditorStorePatch = Partial<EditorStoreState>;

export type EditorStoreUpdate =
  | EditorStorePatch
  | ((state: EditorStoreState) => EditorStorePatch | EditorStoreState);

export type EditorStoreSet = (update: EditorStoreUpdate) => void;

export interface EditorStoreBaseActions {
  selectBrushPreset: (presetId: string, toolId?: string) => void;
  setBrushResizeAnchor: (brushResizeAnchor: Point | null) => void;
  setBrushSettings: (
    patch: Partial<RasterStrokeSettings> | null | undefined,
    toolId?: string
  ) => void;
  setCommentUi: (patch: Partial<CommentUiState>) => void;
  setEditingSelection: (editingSelection: TextEditingSelection) => void;
  setMaskTarget: (maskTarget: MaskTarget | null) => void;
  setMaskView: (maskView: string | null) => void;
  setPixelSelectionGestureActive: (
    isPixelSelectionGestureActive: boolean
  ) => void;
  setRasterCropSession: (rasterCropSession: RasterCropSession | null) => void;
  setSelectionToolSettings: (patch: Partial<SelectionToolSettings>) => void;
  setSnapGuides: (snapGuides: SnapGuide[]) => void;
  setSnappingEnabled: (snappingEnabled: boolean) => void;
}
