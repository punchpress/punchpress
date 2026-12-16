import type {
  ArtboardNodeDocument,
  EmptyNodeDocument,
  GroupNodeDocument,
  ImageNodeDocument,
  NodeDocument,
  PathNodeDocument,
  ShapeNodeDocument,
  TextNodeDocument,
  VectorContourDocument,
  VectorFillRuleDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { OpenTypeFont } from "./fonts/opentype-types";
import type {
  Bounds,
  HitTestOptions,
  PaintedHitRegion,
  Point,
} from "./primitives/geometry-types";

export type NodeType = NodeDocument["type"];

export interface NodeByTypeMap {
  artboard: ArtboardNodeDocument;
  empty: EmptyNodeDocument;
  group: GroupNodeDocument;
  image: ImageNodeDocument;
  path: PathNodeDocument;
  shape: ShapeNodeDocument;
  text: TextNodeDocument;
  vector: VectorNodeDocument;
}

export type LegacyVectorNodeWithContours = VectorNodeDocument & {
  contours?: VectorContourDocument[];
};

export type NodeSurface = "render" | "selection" | "transform";

export interface NodeFrameOptions {
  useGuideBounds?: boolean;
  useSelectionBounds?: boolean;
}

export interface NodeFrame {
  bounds: Bounds | null;
  transform: string | undefined;
}

export interface NodeGeometryPath {
  bounds?: Bounds | null;
  closed?: boolean;
  d: string;
  fill?: string | null;
  fillRule?: VectorFillRuleDocument;
  hasClosedContour?: boolean;
  ink?: Bounds | null;
  key: string;
  layoutMatrix?: {
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    f: number;
  };
  nodeId?: string;
  opacity?: number;
  paintBox?: Bounds | null;
  stroke?: string | null;
  strokeLineCap?: string;
  strokeLineJoin?: string;
  strokeMiterLimit?: number;
  strokeWidth?: number;
  styleNodeId?: string;
  transform?: string | null;
}

export interface TextPathGuide {
  activePathD?: string;
  bounds?: Bounds | null;
  handles?: readonly { key: string; point: Point; role: string }[];
  kind: string;
  pathD?: string;
}

export interface NodeRenderGeometry {
  bbox: Bounds;
  guide?: TextPathGuide | null;
  hitRegions?: readonly PaintedHitRegion[];
  hitTestPoint?: (point: Point, options?: HitTestOptions) => boolean;
  id?: string;
  paintBox?: Bounds | null;
  paths: NodeGeometryPath[];
  ready: boolean;
  selectionBounds?: Bounds | null;
  selectionPoints?: readonly Point[];
}

export type PathEditingOverlayMode = "keep-transform" | "replace-transform";

export interface NodeEditCapabilities {
  canEditPath: boolean;
  canEditText: boolean;
  guide: TextPathGuide | null;
  hasExpandedHitBounds: boolean;
  pathEditingOverlayMode: PathEditingOverlayMode;
  requiresPathEditing: boolean;
}

export type NodeSourceKind =
  | "artboard"
  | "container"
  | "empty"
  | "raster"
  | "text"
  | "vector";

export type NodeResizeMode = "bounds" | "children" | "none" | "scale";
export type NodeRotateMode = "children" | "none" | "self";

export interface PathEditingPointRef {
  contourIndex: number;
  segmentIndex: number;
}

export interface EditablePathSession {
  backend: "vector-path";
  contours: VectorContourDocument[];
  cornerCurveSegments?: readonly unknown[];
  interactionPolicy: {
    canInsertPoint: boolean;
  };
  nodeId: string;
  nodeType: NodeType;
  selectedPoint: PathEditingPointRef | null;
  selectedPoints: readonly PathEditingPointRef[];
}

export interface NodeCapabilities<TNode extends NodeDocument = NodeDocument> {
  applyPaintToGeometry?: (
    node: TNode,
    baseGeometry: NodeRenderGeometry
  ) => NodeRenderGeometry;
  buildGeometry: (
    node: TNode,
    font?: OpenTypeFont | null
  ) => NodeRenderGeometry | null;
  canPersistPathEditing: (node: TNode) => boolean;
  getEditCapabilities: (
    editor: Editor,
    nodeId: string,
    node: TNode
  ) => NodeEditCapabilities;
  getEditablePathSession: (
    editor: Editor,
    nodeId: string,
    node: TNode
  ) => EditablePathSession | null;
  getFrame: (
    editor: Editor,
    nodeId: string,
    node: TNode,
    surface: NodeSurface,
    options?: NodeFrameOptions
  ) => NodeFrame | null;
  getFrameFromGeometry: (
    node: TNode,
    geometry: NodeRenderGeometry | null | undefined,
    surface: NodeSurface,
    options?: NodeFrameOptions
  ) => NodeFrame | null;
  getGeometrySignature: (node: TNode, fontRevision: number) => string;
  getPaintSignature?: (node: TNode) => string;
  getHitBounds: (editor: Editor, nodeId: string, node: TNode) => Bounds | null;
  getLocalBounds: (
    editor: Editor,
    nodeId: string,
    node: TNode,
    surface: NodeSurface,
    options?: NodeFrameOptions
  ) => Bounds | null;
  getResizeMode: (
    editor: Editor,
    nodeId: string,
    node: TNode
  ) => NodeResizeMode;
  getRotateMode: (
    editor: Editor,
    nodeId: string,
    node: TNode
  ) => NodeRotateMode;
  getSourceKind: (node: TNode) => NodeSourceKind;
  getSurfaceGeometry: (
    editor: Editor,
    nodeId: string
  ) => NodeRenderGeometry | null;
  type: TNode["type"];
}
