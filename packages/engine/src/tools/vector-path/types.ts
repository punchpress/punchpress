import type {
  VectorContourDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type paper from "paper";
import type { Editor } from "../../editor";
import type { PathEditingPointRef } from "../../nodes/node-capabilities-types";
import type { PenHoverState } from "../pen-tool-types";

export interface VectorPoint2D {
  x: number;
  y: number;
}

export interface VectorMatrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export type VectorPathPoint = PathEditingPointRef;

export type VectorPathPointRole = "anchor" | "handle-in" | "handle-out";

export type VectorPathCursorMode = "body" | "insert" | "point";

export interface VectorCursorCompanion {
  kind: "label";
  offsetX?: number;
  offsetY?: number;
  text: string;
}

export interface VectorCornerDragIdentity {
  anchor: VectorPoint2D;
  contourIndex: number;
  key: string;
}

export interface VectorCornerWidgetGeometry {
  anchor: VectorPoint2D;
  center: VectorPoint2D;
  cornerAngle: number;
  currentRadius: number;
  direction: VectorPoint2D;
  localMaxRadius: number;
  maxDistancePx: number;
  maxRadius: number;
  minDistancePx: number;
  pixelsPerLocalUnit: number;
}

export type VectorCornerDragScope = "active" | "all" | "selected" | null;

export interface VectorCornerDragSession {
  adjustedPoints: VectorPathPoint[];
  displayGeometry: VectorCornerWidgetGeometry;
  displayRadius: number;
  identity: VectorCornerDragIdentity;
  isAtMax: boolean;
  maxRadius: number;
}

export interface VectorCornerCurveSegment {
  contourIndex: number;
  endIndex?: number;
  endSegment?: VectorSegmentDocument;
  key?: string;
  startIndex?: number;
  startSegment?: VectorSegmentDocument;
}

export interface PenPreviewTarget {
  segmentIndex: number;
  type: "start-anchor";
}

export interface PenPreviewState {
  contourIndex: number;
  handleIn?: VectorPoint2D;
  kind: "segment";
  nodeId: string;
  pointer: VectorPoint2D;
  target: PenPreviewTarget | null;
}

export type PenHoverTarget = Pick<
  PenHoverState,
  "contourIndex" | "intent" | "point" | "role" | "segmentIndex"
> | null;

export type HoveredPoint =
  | (VectorPathPoint & {
      role: VectorPathPointRole;
    })
  | null;

export interface VectorEndpointDragTarget {
  behavior: "close-contour" | "snap-endpoint";
  contourIndex: number;
  point: VectorPoint2D;
  segmentIndex: number;
}

export type PendingPress =
  | {
      additive: boolean;
      origin: paper.Point;
      type: "empty";
    }
  | {
      contourIndex: number;
      origin: paper.Point;
      role: VectorPathPointRole;
      segmentIndex: number;
      type: "point";
    }
  | {
      contourIndex: number;
      curveIndex: number;
      offset: number;
      type: "insert";
    }
  | {
      type: "body";
    };

export type ActivePointDrag = Extract<PendingPress, { type: "point" }>;

export type PaperToolEvent = paper.ToolEvent & { event?: MouseEvent };

export interface VectorPaperThemeTokens {
  anchorSelectedWidthPx: number;
  anchorWidthPx: number;
  handleLineWidthPx: number;
  hoverHalo: string;
  indicatorWidthPx: number;
  selected: string;
  surface: string;
  warning: string;
  warningSoft: string;
  warningStrong: string;
}

export interface VectorPaperSessionInteractionPolicy {
  canInsertPoint: boolean;
}

export interface VectorPaperSessionSyncOptions {
  pinnedLocalPoint?: VectorPoint2D | null;
  pinnedWorldPoint?: VectorPoint2D | null;
  transient?: boolean;
}

export interface VectorPaperSessionScene {
  activeDragSession?: VectorCornerDragSession | null;
  contours: VectorContourDocument[];
  cornerCurveSegments?: readonly VectorCornerCurveSegment[];
  hoveredCornerHandlePoint?: VectorPathPoint | null;
  interactionPolicy?: VectorPaperSessionInteractionPolicy | null;
  isPanning?: boolean;
  matrix: VectorMatrix2D;
  metrics: {
    height: number;
    width: number;
  };
  nodeStrokeWidth?: number;
  penHover?: PenHoverTarget;
  penPreview?: PenPreviewState | null;
  selectedPoint?: VectorPathPoint | null;
  selectedPoints?: readonly VectorPathPoint[];
}

export interface VectorPaperSessionHost {
  getCanvasPoint: (clientX: number, clientY: number) => VectorPoint2D | null;
  getExternalCanvasNodeId: (
    nodeId: string,
    clientX: number,
    clientY: number
  ) => string | null;
  resolveThemeTokens?: (canvas: HTMLCanvasElement) => VectorPaperThemeTokens;
  setActiveCursorCompanionLabel: (text: string | null) => void;
  setActiveCursorMode: (mode: VectorPathCursorMode | null) => void;
  setHoverCursorMode: (mode: VectorPathCursorMode | null) => void;
}

export interface VectorPaperSessionOptions {
  canvas: HTMLCanvasElement;
  editor: Editor;
  host: VectorPaperSessionHost;
  nodeId: string;
  onChange: (
    contours: VectorContourDocument[],
    options?: VectorPaperSessionSyncOptions
  ) => void;
  onExitPathEditing: () => void;
  onHistoryCommit: (historyMark: string | null) => void;
  onHistoryStart: () => string | null;
  syncPathSelection?: boolean;
}

export interface VectorPaperSessionHandle {
  destroy: () => void;
  render: (scene: VectorPaperSessionScene | null) => void;
}
