import type {
  AppearanceDocument,
  EffectDocument,
  FillLayerDocument,
  PaintDocument,
  StrokeLayerDocument,
} from "@punchpress/punch-schema";

export type Appearance = AppearanceDocument;
export type FillLayer = FillLayerDocument;
export type StrokeLayer = StrokeLayerDocument;

export type Paint = PaintDocument;

export interface AppearanceFillDraw {
  kind: "fill";
  layerId: string;
  opacity: number;
  paint: Paint;
}

export interface AppearanceStrokeDraw {
  align: StrokeLayer["align"];
  cap: StrokeLayer["cap"];
  join: StrokeLayer["join"];
  kind: "stroke";
  layerId: string;
  miterLimit: number;
  opacity: number;
  paint: Paint;
  width: number;
}

export type AppearanceDraw = AppearanceFillDraw | AppearanceStrokeDraw;

export interface AppearancePass {
  fill: AppearanceFillDraw | null;
  key: string;
  stroke: AppearanceStrokeDraw | null;
}

export interface Bounds {
  height: number;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  width: number;
}

export interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface AppearancePath {
  bounds?: Bounds | null;
  closed?: boolean;
  d: string;
  fillRule?: "evenodd" | "nonzero";
  ink?: Bounds | null;
  hasClosedContour?: boolean;
  key: string;
  layoutMatrix?: Matrix;
  paintBox?: Bounds | null;
  transform?: string | null;
}

export interface AppearanceObject {
  extrusions?: readonly Extract<EffectDocument, { kind: "extrude" }>[];
  draws: readonly AppearanceDraw[];
  key: string;
  opacity: number;
  paintBox: Bounds | null;
  paintSpace: "node" | "path";
  passes: readonly AppearancePass[];
  paths: readonly AppearancePath[];
  styleNodeId: string;
}
