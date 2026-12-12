import {
  getTransformedBounds,
  invertMatrix,
} from "../../selection/transform/node-transform-matrix";
import type { SvgElement } from "../appearance-elements";
import type { Bounds } from "../appearance-types";
import type { Matrix, PixelMaskPlan, VectorMaskPlan } from "./mask-plan";

export interface MaskSpaceTarget {
  content: Bounds;
  makeId: (key: string) => string;
  ownerKey: string;
  toContent: Matrix;
}

const formatNumber = (value: number) => String(Number(value.toFixed(4)));

export const shapeMask = (
  primitives: SvgElement[],
  plan: PixelMaskPlan | VectorMaskPlan,
  region: Record<string, string>
) => {
  const steps = [...primitives];
  const last = () => steps.at(-1)?.attributes.result ?? "SourceAlpha";

  if (plan.feather > 0) {
    steps.push({
      attributes: {
        in: last(),
        result: "feathered",
        stdDeviation: formatNumber(plan.feather / 2),
        ...region,
      },
      key: "feathered",
      tag: "feGaussianBlur",
    });
  }

  if (plan.density < 1) {
    steps.push(
      alphaTransfer(last(), "density", plan.density, 1 - plan.density, region)
    );
  }

  return { primitives: steps, region, source: null as SvgElement | null };
};

export const getFilterRegion = (
  plan: PixelMaskPlan | VectorMaskPlan,
  target: MaskSpaceTarget
) => {
  const inverse = invertMatrix(target.toContent);
  const content =
    (inverse && getTransformedBounds(inverse, target.content)) ||
    target.content;
  const pad = 2 * plan.feather + 1;

  return toRegion({
    height: content.height + 2 * pad,
    maxX: content.maxX + pad,
    maxY: content.maxY + pad,
    minX: content.minX - pad,
    minY: content.minY - pad,
    width: content.width + 2 * pad,
  });
};

export const alphaTransfer = (
  input: string,
  result: string,
  slope: number,
  intercept: number,
  region: Record<string, string>
): SvgElement => ({
  attributes: { in: input, result, ...region },
  children: [
    {
      attributes: {
        intercept: formatNumber(intercept),
        slope: formatNumber(slope),
        type: "linear",
      },
      key: "a",
      tag: "feFuncA",
    },
  ],
  key: result,
  tag: "feComponentTransfer",
});

export const group = (
  key: string,
  attributes: Record<string, string>,
  children: readonly SvgElement[]
): SvgElement => ({ attributes, children, key, tag: "g" });

export const toRegion = (bounds: Bounds) => ({
  height: formatNumber(bounds.height),
  width: formatNumber(bounds.width),
  x: formatNumber(bounds.minX),
  y: formatNumber(bounds.minY),
});

export const formatMatrix = (matrix: Matrix) => {
  const { a, b, c, d, e, f } = matrix;

  if (a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0) {
    return null;
  }

  return `matrix(${[a, b, c, d, e, f].map((value) => Number(value.toFixed(6))).join(" ")})`;
};
