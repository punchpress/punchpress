import type {
  LayerMaskDocument,
  NodeDocument,
  VectorContourDocument,
  VectorFillRuleDocument,
  VectorMaskDocument,
} from "@punchpress/punch-schema";
import { IDENTITY_MATRIX } from "../../selection/transform/node-transform-matrix";
import { canBeClipBase } from "./clipping";

export interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

type MaskSpace = "content" | "parent";

interface MaskShaping {
  density: number;
  feather: number;
  matrix: Matrix;
  space: MaskSpace;
}

export interface PixelMaskPlan extends MaskShaping {
  bounds: LayerMaskDocument["bounds"];
  kind: "pixels";
  outside: 0 | 255;
  src: string;
}

interface UniformMaskPlan {
  alpha: number;
  kind: "uniform";
}

export interface VectorMaskPlan extends MaskShaping {
  contours: readonly VectorContourDocument[];
  fillRule: VectorFillRuleDocument;
  hard: boolean;
  invert: boolean;
}

export interface MaskPlan {
  layer: PixelMaskPlan | UniformMaskPlan | null;
  vector: VectorMaskPlan | null;
}

export const getMaskPlan = (
  node:
    | NodeDocument
    | {
        mask?: LayerMaskDocument | null;
        vectorMask?: VectorMaskDocument | null;
      },
  { livePixels = false } = {}
): MaskPlan | null => {
  const layer = getLayerMaskPlan("mask" in node ? node.mask : null, livePixels);
  const vector = getVectorMaskPlan(
    "vectorMask" in node ? node.vectorMask : null
  );

  return layer || vector ? { layer, vector } : null;
};

const getLayerMaskPlan = (
  mask: LayerMaskDocument | null | undefined,
  livePixels: boolean
): PixelMaskPlan | UniformMaskPlan | null => {
  if (!mask?.enabled || mask.density === 0) {
    return null;
  }

  if (
    !(mask.src || livePixels) ||
    mask.bounds.width === 0 ||
    mask.bounds.height === 0
  ) {
    const alpha = 1 - mask.density + (mask.density * mask.outside) / 255;
    return alpha >= 1 ? null : { alpha, kind: "uniform" };
  }

  return {
    ...getShaping(mask),
    bounds: mask.bounds,
    kind: "pixels",
    outside: mask.outside,
    src: mask.src ?? "",
  };
};

const getVectorMaskPlan = (
  mask: VectorMaskDocument | null | undefined
): VectorMaskPlan | null => {
  if (!mask?.enabled || mask.density === 0) {
    return null;
  }

  if (mask.contours.length === 0 && mask.invert) {
    return null;
  }

  return {
    ...getShaping(mask),
    contours: mask.contours,
    fillRule: mask.fillRule,
    hard: mask.density === 1 && mask.feather === 0 && !mask.invert,
    invert: mask.invert,
  };
};

const getShaping = (
  mask: LayerMaskDocument | VectorMaskDocument
): MaskShaping => {
  const { density, feather, linked, placement } = mask;

  if (linked || !placement) {
    return { density, feather, matrix: IDENTITY_MATRIX, space: "content" };
  }

  const [a, b, c, d, e, f] = placement;
  return { density, feather, matrix: { a, b, c, d, e, f }, space: "parent" };
};

interface PaintNode {
  clipped?: boolean;
  type: string;
}

type PaintUnit<TNode extends PaintNode> =
  | { kind: "node"; node: TNode }
  | { base: TNode; clipped: readonly TNode[]; kind: "clip" };

export const getPaintUnits = <TNode extends PaintNode>(
  siblings: readonly TNode[]
): PaintUnit<TNode>[] => {
  const units: PaintUnit<TNode>[] = [];
  let base: TNode | null = null;
  let clipped: TNode[] = [];

  const flush = () => {
    if (base) {
      units.push(
        clipped.length > 0
          ? { base, clipped, kind: "clip" }
          : { kind: "node", node: base }
      );
    }

    base = null;
    clipped = [];
  };

  for (const node of siblings) {
    if (node.clipped && base) {
      clipped.push(node);
      continue;
    }

    flush();

    if (node.clipped || !canBeClipBase(node)) {
      units.push({ kind: "node", node });
    } else {
      base = node;
    }
  }

  flush();

  return units;
};
