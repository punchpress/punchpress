import type { NodeDocument, TransformDocument } from "@punchpress/punch-schema";

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  height: number;
  width: number;
}

export interface BoundsEdges {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

export interface Bounds extends BoundsEdges, Size {}

export interface TransformLike {
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  x: number;
  y: number;
}

export interface HasTransform {
  transform: TransformLike;
}

export type MaybeHasTransform = NodeDocument | { transform?: TransformLike };

export interface TransformFrame {
  localCenter: Point;
  rotation: number;
  scaleX: number;
  scaleY: number;
  worldCenter: Point;
}

export type ResizeDirection = readonly [number, number];
export type ResizeCorner = "ne" | "nw" | "se" | "sw";
export type ResizeHandle = "e" | "n" | "ne" | "nw" | "s" | "se" | "sw" | "w";

export interface PathContour {
  closed: boolean;
  points: Point[];
}

export type PathCommand =
  | { type: "M"; x: number; y: number }
  | { type: "L"; x: number; y: number }
  | {
      type: "C";
      x: number;
      x1: number;
      x2: number;
      y: number;
      y1: number;
      y2: number;
    }
  | { type: "Q"; x: number; x1: number; y: number; y1: number }
  | { type: "Z" };

export interface HitRegionContourInput {
  closed: boolean;
  points?: readonly Point[];
  segments?: readonly {
    handleIn?: Point;
    handleOut?: Point;
    point: Point;
    pointType?: string;
  }[];
}

export interface PaintedHitRegion {
  contours: PathContour[];
  filled: boolean;
  fillRule: string;
  paints: boolean;
  strokeInsideReach: number;
  strokeOutsideReach: number;
  stroked: boolean;
}

export interface HitTestPaintOverride {
  filled: boolean;
  insideReach: number;
  outsideReach: number;
}

export interface HitTestOptions {
  box?: boolean;
  hitInside?: boolean;
  margin?: number;
  paint?: HitTestPaintOverride;
}

export interface HitTestableGeometryBase {
  bbox?: Bounds | null;
  hitRegions?: readonly PaintedHitRegion[];
}

export type WithHitTestBehavior<TGeometry extends HitTestableGeometryBase> =
  TGeometry & {
    hitTestPoint: (point: Point, options?: HitTestOptions) => boolean;
  };

export type TransformPatch = Partial<TransformDocument>;
