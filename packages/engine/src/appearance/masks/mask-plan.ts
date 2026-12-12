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

// Where a mask's coordinates live. "content": the node's own drawing space
// (node-local units; an image's sample plane, where its payload is placed;
// a group's parent space, since groups have identity transforms).
// "parent": an unlinked mask's captured parent-space placement.
type MaskSpace = "content" | "parent";

interface MaskShaping {
  density: number;
  feather: number;
  // Mask space into `space`.
  matrix: Matrix;
  space: MaskSpace;
}

// A painted layer mask: `src` pixels over `bounds`, `outside` elsewhere.
export interface PixelMaskPlan extends MaskShaping {
  bounds: LayerMaskDocument["bounds"];
  kind: "pixels";
  outside: 0 | 255;
  src: string;
}

// A mask with the same value everywhere (never painted): just an alpha.
interface UniformMaskPlan {
  alpha: number;
  kind: "uniform";
}

export interface VectorMaskPlan extends MaskShaping {
  contours: readonly VectorContourDocument[];
  fillRule: VectorFillRuleDocument;
  // A hard, full-strength, non-inverted path: a plain clip path.
  hard: boolean;
  invert: boolean;
}

export interface MaskPlan {
  layer: PixelMaskPlan | UniformMaskPlan | null;
  vector: VectorMaskPlan | null;
}

// One resolved mask definition per node, read by every renderer. Null when
// nothing would change the node's pixels. Alpha = content · layer · vector.
// `livePixels`: a mask with allocated bounds reads the resident plane, so
// pixels painted since load (not yet encoded into `src`) still mask.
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

// Density and feather: m' = (1 - d) + d · blur(m, feather / 2).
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

// Groups siblings (bottom first) into paint units. A clip group is a base
// plus the consecutive `clipped` siblings directly above it. A clipped node
// with no base below (bottom of its parent, or above an artboard) paints
// unclipped. An empty base clips its stack to nothing.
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
