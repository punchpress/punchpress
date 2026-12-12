import type { NodeDocument } from "@punchpress/punch-schema";
import type { Bounds } from "../../appearance/appearance-types";
import type { DropShadow } from "../../appearance/effects/effect-model";
import type { MaskPlan, Matrix } from "../../appearance/masks/mask-plan";
import type { SvgContent } from "./composite-svg-content";

export type CompositeUnit =
  | { kind: "node"; node: CompositeNode }
  | { base: CompositeNode; clipped: CompositeNode[]; kind: "clip" };

export type CompositeContent =
  | { kind: "group"; units: CompositeUnit[] }
  | { base: Bounds; height: number; kind: "image"; src: string; width: number }
  | SvgContent
  | { kind: "none" };

export interface CompositeNode {
  content: CompositeContent;
  effects: readonly DropShadow[];
  id: string;
  mask: MaskPlan | null;
  maskLinked: boolean;
  maskMatrix: Matrix | null;
  maskOutside: 0 | 255 | null;
  matrix: Matrix;
  opacity: number;
  showMask: boolean;
  vectorMaskLinked: boolean;
  vectorMaskMatrix: Matrix | null;
  vectorMaskPath: string | null;
}

export interface CompositePlan {
  ink: Bounds | null;
  unit: CompositeUnit;
}

export type PaintUnitEntry =
  | { kind: "node"; node: NodeDocument }
  | { base: NodeDocument; clipped: NodeDocument[]; kind: "clip" };
