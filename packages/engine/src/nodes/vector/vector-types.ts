import type {
  AppearanceDocument,
  PathNodeDocument,
  TransformDocument,
  VectorContourDocument,
  VectorFillRuleDocument,
  VectorNodeDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type {
  Bounds,
  PaintedHitRegion,
  Point,
} from "../../primitives/geometry-types";

export interface VectorCurve {
  nextIndex?: number;
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
}

export interface SharpVectorSegmentCornerControl {
  anchor: Point;
  bisector: Point;
  cornerAngle: number;
  currentRadius: number;
  kind: "sharp";
  maxRadius: number;
  nextCurve: VectorCurve;
  nextCurveLength: number;
  nextDirection: Point;
  previousCurve: VectorCurve;
  previousCurveLength: number;
  previousDirection: Point;
  segmentIndex: number;
}

export interface SharpVectorCornerControl extends SharpVectorSegmentCornerControl {
  contourIndex: number;
  key: string;
}

export interface DetectedVectorCornerControl {
  anchor: Point;
  bisector: Point;
  contourIndex: number;
  cornerAngle: number;
  currentRadius: number;
  endIndex: number;
  key: string;
  kind: "detected";
  maxRadius: number;
  nextIndex: number;
  previousIndex: number;
  selectedSegmentIndex: number;
  startIndex: number;
  virtualCorner: Point;
}

export type VectorCornerControl =
  | DetectedVectorCornerControl
  | SharpVectorCornerControl;

export type VectorCornerRadiusDescriptor = Pick<
  VectorCornerControl,
  "cornerAngle" | "currentRadius"
>;

export interface LogicalCornerVertex {
  anchor: Point;
  control: VectorCornerControl | null;
  currentCutDistance: number;
  selected: boolean;
}

export interface VectorContourWithStyle extends VectorContourDocument {
  appearance?: AppearanceDocument | null;
  fill?: string | null;
  fillRule?: VectorFillRuleDocument;
  id?: string;
  insideReach?: number;
  outsideReach?: number;
  paints?: boolean;
  stroke?: string | null;
  visible?: boolean;
}

export interface ContourOwnedVectorNode extends VectorNodeDocument {
  appearance?: AppearanceDocument | null;
  contours: VectorContourWithStyle[];
  fillRule?: VectorFillRuleDocument;
}

export interface PathNodeWithLegacyContours extends PathNodeDocument {
  closed?: boolean;
  segments?: VectorSegmentDocument[];
}

export interface LegacyVectorNodeInput {
  contours?: readonly VectorContourWithStyle[] | null;
  id: string;
  transform?: TransformDocument;
}

export interface VectorRenderEntry {
  bounds: Bounds | null;
  closed: boolean | undefined;
  d: string;
  fillRule: VectorFillRuleDocument;
  hasClosedContour: boolean | undefined;
  ink: Bounds | null;
  key: string;
  paintBox: Bounds | null;
  styleNodeId: string;
  transform: string | null;
}

export interface VectorPathGeometryLike {
  bbox: Bounds;
  hitRegions?: readonly PaintedHitRegion[];
  paintBox?: Bounds | null;
  paths: readonly {
    closed?: boolean;
    d: string;
    hasClosedContour?: boolean;
    ink?: Bounds | null;
  }[];
}
