import type { NodeRecord } from "@punchpress/punch-schema";
import { transformContours } from "./mask-link";
import { translation } from "./mask-matrices";

export const translateFrameChild = (
  node: NodeRecord,
  dx: number,
  dy: number
): NodeRecord => {
  const next = { ...node };
  if ("transform" in next) {
    const { transform } = next;
    next.transform = { ...transform, x: transform.x + dx, y: transform.y + dy };
  }
  for (const key of ["mask", "vectorMask"] as const) {
    if (!("mask" in next)) break;
    const mask = next[key];
    if (mask?.placement) {
      const [a, b, c, d, x, y] = mask.placement;
      const placement: typeof mask.placement = [a, b, c, d, x + dx, y + dy];
      if ("contours" in mask) next.vectorMask = { ...mask, placement };
      else next.mask = { ...mask, placement };
    }
  }
  if (next.type === "group") {
    if (next.mask?.linked && next.mask.bounds.width > 0) {
      const { bounds } = next.mask;
      next.mask = {
        ...next.mask,
        bounds: {
          ...bounds,
          x: Math.round(bounds.x + dx),
          y: Math.round(bounds.y + dy),
        },
      };
    }
    if (next.vectorMask?.linked) {
      next.vectorMask = {
        ...next.vectorMask,
        contours: transformContours(
          next.vectorMask.contours,
          translation(dx, dy)
        ),
      };
    }
  }
  return next;
};
