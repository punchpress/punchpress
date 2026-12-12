import type { TextNodeDocument, WarpDocument } from "@punchpress/punch-schema";
import type {
  Bounds,
  PathContour,
  Point,
} from "../../primitives/geometry-types";

export interface GlyphLayoutMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface TextGeometryPath {
  bounds?: Bounds | null;
  d: string;
  key: string;
  layoutMatrix?: GlyphLayoutMatrix;
  transform?: string;
}

export interface LayoutGlyph {
  advance: number;
  baseX: number;
  baseY: number;
  bounds: Bounds;
  centerX: number;
  char: string;
  contours: PathContour[];
  path: string;
}

export interface TextGlyphLayout {
  appliedTracking: number;
  glyphs: LayoutGlyph[];
  naturalGlyphCenters: number[];
  naturalTotalWidth: number;
  totalWidth: number;
}

export type ArchWarp = Extract<WarpDocument, { kind: "arch" }>;
export type WaveWarp = Extract<WarpDocument, { kind: "wave" }>;
export type SlantWarp = Extract<WarpDocument, { kind: "slant" }>;
export type CircleWarp = Extract<WarpDocument, { kind: "circle" }>;

export type ArchTextNode = TextNodeDocument & { warp: ArchWarp };
export type WaveTextNode = TextNodeDocument & { warp: WaveWarp };
export type SlantTextNode = TextNodeDocument & { warp: SlantWarp };
export type CircleTextNode = TextNodeDocument & { warp: CircleWarp };

export interface TextGuideHandle {
  key: string;
  point: Point;
  role: string;
}

export interface CircleGuide {
  activePathD: string;
  bounds: Bounds;
  center: Point;
  centerAngleDeg: number;
  handles: TextGuideHandle[];
  kind: "circle";
  pathD: string;
  radius: number;
}

export interface TextEstimateInput {
  fontSize: number;
  text: string;
}
