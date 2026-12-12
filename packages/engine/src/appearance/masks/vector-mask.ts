import type { VectorContourDocument } from "@punchpress/punch-schema";
import { format } from "../../nodes/primitives/math";
import { getVectorCurveControlPoints } from "../../nodes/vector/vector-curve";
import type { SvgElement } from "../appearance-elements";
import {
  alphaTransfer,
  formatMatrix,
  getFilterRegion,
  group,
  type MaskSpaceTarget,
  shapeMask,
} from "./mask-filter";
import type { VectorMaskPlan } from "./mask-plan";

export const buildVectorMask = (
  plan: VectorMaskPlan,
  target: MaskSpaceTarget
) => {
  const region = getFilterRegion(plan, target);
  const primitives = plan.invert
    ? [alphaTransfer("SourceAlpha", "inverse", -1, 1, region)]
    : [];

  return {
    ...shapeMask(primitives, plan, region),
    source: {
      attributes: {
        d: getVectorMaskPathData(plan.contours),
        fill: "#ffffff",
        "fill-rule": plan.fillRule,
      },
      key: "path",
      tag: "path" as const,
    },
  };
};

// A hard, full-strength path mask is a plain clip path.
export const applyClip = (
  children: SvgElement[],
  plan: VectorMaskPlan,
  target: MaskSpaceTarget
): SvgElement[] => {
  const clipId = target.makeId(
    JSON.stringify(["vector-clip", target.ownerKey])
  );
  const toContent = formatMatrix(target.toContent);
  const clipPath: SvgElement = {
    attributes: { clipPathUnits: "userSpaceOnUse", id: clipId },
    children: [
      {
        attributes: {
          "clip-rule": plan.fillRule,
          d: getVectorMaskPathData(plan.contours),
          ...(toContent ? { transform: toContent } : {}),
        },
        key: "path",
        tag: "path",
      },
    ],
    key: clipId,
    tag: "clipPath",
  };

  return [
    {
      attributes: {},
      children: [clipPath],
      key: `${clipId}-defs`,
      tag: "defs",
    },
    group(`${clipId}-owner`, { "clip-path": `url(#${clipId})` }, children),
  ];
};

// SVG path data for vector mask contours (handles are relative to points).
export const getVectorMaskPathData = (
  contours: readonly VectorContourDocument[]
) => {
  return contours.map(getContourPathData).join(" ");
};

const getContourPathData = (contour: VectorContourDocument) => {
  const [first] = contour.segments;
  const commands = [`M ${format(first.point.x)} ${format(first.point.y)}`];
  const curveCount = contour.closed
    ? contour.segments.length
    : contour.segments.length - 1;

  for (let index = 0; index < curveCount; index += 1) {
    const curve = getVectorCurveControlPoints(contour, index);

    if (curve) {
      commands.push(
        `C ${[curve.p1, curve.p2, curve.p3]
          .map((point) => `${format(point.x)} ${format(point.y)}`)
          .join(" ")}`
      );
    }
  }

  if (contour.closed) {
    commands.push("Z");
  }

  return commands.join(" ");
};
