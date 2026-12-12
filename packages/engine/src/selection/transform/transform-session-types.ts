import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
  NodeDocument,
  ShapeNodeDocument,
  TextNodeDocument,
} from "@punchpress/punch-schema";
import type { Effect } from "../../appearance/effects/effect-model";
import type { MovableMask } from "../../appearance/masks/mask-move";
import type { NodePatch } from "../../document/state/store/editor-store-types";
import type { TextPathGuide } from "../../nodes/node-capabilities-types";
import type {
  Bounds,
  Point,
  ResizeDirection,
  ResizeHandle,
  TransformFrame,
} from "../../nodes/primitives/geometry-types";
import type { SnapBounds, SnapTargets } from "../snapping/snap-targets";

export interface AffineMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface TransformDragEvent {
  left: number;
  target?: { dataset: { nodeId?: string } } | null;
  top: number;
}

export interface SelectionDragOptions {
  cancel?: boolean;
  delta?: Point;
  dragEvents?: readonly TransformDragEvent[];
  left?: number;
  lockAxis?: boolean;
  offset?: Point;
  queueRefresh?: boolean;
  snap?: boolean;
  top?: number;
}

export interface MoveSelectionSession {
  baseBBoxes: Map<string, Bounds>;
  baseSnapBounds: SnapBounds | null;
  baseTransforms: Map<string, Point>;
  effectiveNodeIdSet: Set<string>;
  lockedAxis: "x" | "y" | null;
  maskMove: MovableMask | null;
  nodeIds: string[];
  previewDelta: Point;
  previewNodeIdSet: Set<string>;
  previewNodeIds: string[];
  snapTargets: SnapTargets | null;
}

export interface SelectionDragSession {
  changed: boolean;
  historyMark: string;
  initialSelectedNodeIds: string[];
  isActive?: boolean;
  moveSession: MoveSelectionSession;
}

export type BaseNodeWithBBox<TNode extends NodeDocument = NodeDocument> =
  TNode & {
    bbox: Bounds;
  };

export type RotateSelectionSession =
  | {
      baseNodes: Map<string, BaseNodeWithBBox>;
      mode: "live";
      nodeIds: string[];
      selectionCenter: Point;
    }
  | {
      baseNodes: Map<string, BaseNodeWithBBox>;
      effectContainers: Map<string, readonly Effect[]>;
      mode: "aggregate";
      nodeIds: string[];
      previewDeltaRotation: number;
      previewNodeIds: string[];
      selectionCenter: Point;
    };

export interface ResizeSessionCommon {
  baseSnapBounds?: SnapBounds | null;
  masksScaled?: boolean;
  nodeIds: string[];
  snapTargets?: SnapTargets | null;
  startPointCanvas?: Point | null;
}

export interface ArtboardBoxResizeSession extends ResizeSessionCommon {
  baseBBox: Bounds;
  baseNode: ArtboardNodeDocument;
  handle: ResizeHandle;
  mode: "artboard-box";
}

export interface RasterBoxResizeSession extends ResizeSessionCommon {
  anchorCanvas: Point;
  baseBBox: Bounds;
  baseNode: ImageNodeDocument;
  handle: ResizeHandle;
  mode: "raster-box";
  previewNodeUpdate?: ImageNodeDocument | null;
}

export interface RasterScaleResizeSession extends ResizeSessionCommon {
  anchorCanvas: Point;
  baseBBox: Bounds;
  baseNode: ImageNodeDocument;
  centerCanvas: Point;
  direction: ResizeDirection;
  mode: "raster-scale";
  previewNodeUpdate?: NodePatch | null;
}

export interface ShapeBoxResizeSession extends ResizeSessionCommon {
  anchorCanvas: Point;
  baseBBox: Bounds;
  baseNode: ShapeNodeDocument;
  handle: ResizeHandle;
  mode: "shape-box";
  previewNodeUpdate?: NodePatch | null;
}

export interface SingleScaleResizeSession extends ResizeSessionCommon {
  anchorCanvas: Point;
  baseBBox: Bounds;
  baseNode: NodeDocument;
  centerCanvas: Point;
  direction: ResizeDirection;
  mode: "single-scale";
  pathEditing: boolean;
}

export interface AggregateResizeSession extends ResizeSessionCommon {
  anchorCanvas: Point;
  baseNodes: Map<string, BaseNodeWithBBox>;
  centerCanvas: Point;
  mode: "aggregate";
  pivotCanvas: Point;
  previewNodeIds: string[];
  previewScale: number;
}

export type ResizeSelectionSession =
  | AggregateResizeSession
  | ArtboardBoxResizeSession
  | RasterBoxResizeSession
  | RasterScaleResizeSession
  | ShapeBoxResizeSession
  | SingleScaleResizeSession;

export interface EditableTextGuideState {
  bbox: Bounds;
  guide: TextPathGuide & {
    bendScale?: number;
    center?: Point;
    centerAngleDeg?: number;
    cycleScale?: number;
  };
  node: TextNodeDocument;
  transformFrame: TransformFrame;
}

export type TextPathEditMode =
  | "amplitude"
  | "bend"
  | "cycles"
  | "position"
  | "slant";

export type TextPathEditSession =
  | {
      angleOffsetDeg: number;
      guideCenterWorld: Point;
      mode: "position";
      nodeId: string;
      transformFrame: TransformFrame;
    }
  | {
      bendScale: number;
      mode: "bend";
      nodeId: string;
      pinnedRenderCenterWorld: Point;
      startBend: number;
      startLocalY: number;
      transformFrame: TransformFrame;
    }
  | {
      mode: "amplitude";
      nodeId: string;
      pinnedRenderCenterWorld: Point;
      startAmplitude: number;
      startLocalY: number;
      transformFrame: TransformFrame;
    }
  | {
      cycleScale: number;
      mode: "cycles";
      nodeId: string;
      pinnedRenderCenterWorld: Point;
      startCycles: number;
      startLocalX: number;
      transformFrame: TransformFrame;
    }
  | {
      mode: "slant";
      nodeId: string;
      pinnedRenderCenterWorld: Point;
      startLocalY: number;
      startRise: number;
      transformFrame: TransformFrame;
    };
