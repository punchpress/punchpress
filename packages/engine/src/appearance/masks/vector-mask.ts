import type { VectorContourDocument } from "@punchpress/punch-schema";
import { format } from "../../math";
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
    const current = contour.segments[index];
    const nextIndex =
      index < contour.segments.length - 1 ? index + 1 : contour.closed ? 0 : -1;
    const next = nextIndex >= 0 ? contour.segments[nextIndex] : null;

    if (current && next) {
      const p1 = {
        x: current.point.x + current.handleOut.x,
        y: current.point.y + current.handleOut.y,
      };
      const p2 = {
        x: next.point.x + next.handleIn.x,
        y: next.point.y + next.handleIn.y,
      };
      commands.push(
        `C ${[p1, p2, next.point]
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
