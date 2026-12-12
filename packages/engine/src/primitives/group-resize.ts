import type {
  ImageNodeDocument,
  PathNodeDocument,
  ShapeNodeDocument,
  TextNodeDocument,
  VectorNodeDocument,
  WarpDocument,
} from "@punchpress/punch-schema";
import { scaleAppearanceStrokes } from "../appearance/appearance-layers";
import { getNodeAppearance } from "../appearance/node-appearance";
import { getScaledEffectsUpdate } from "../effects/effect-transform";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../nodes/text/model";
import type {
  BoundsEdges,
  Point,
  ResizeCorner,
  ResizeDirection,
} from "./geometry-types";
import { round } from "./math";
import {
  getLocalBoundsCenter,
  getNodeRotationCenter,
  rotateVector,
} from "./rotation";

type ScalableNode =
  | ImageNodeDocument
  | PathNodeDocument
  | ShapeNodeDocument
  | TextNodeDocument
  | VectorNodeDocument;

const getScaledWarp = (
  warp: WarpDocument | null | undefined,
  scale: number
): WarpDocument | null => {
  if (!warp) {
    return null;
  }

  if (warp.kind === "circle") {
    return {
      ...warp,
      radius: round(Math.max(1, warp.radius * scale), 2),
    };
  }

  if (warp.kind === "wave") {
    return {
      ...warp,
      amplitude: round(warp.amplitude * scale, 2),
    };
  }

  if (warp.kind === "slant") {
    return {
      ...warp,
      rise: round(warp.rise * scale, 2),
    };
  }

  return warp;
};

export const getResizeCorner = (
  direction: ResizeDirection,
  opposite = false
): ResizeCorner => {
  const [horizontalDirection, verticalDirection] = opposite
    ? [-direction[0], -direction[1]]
    : direction;

  return `${verticalDirection > 0 ? "s" : "n"}${
    horizontalDirection > 0 ? "e" : "w"
  }` as ResizeCorner;
};

export const getCornerPointFromBounds = (
  bounds: BoundsEdges,
  corner: ResizeCorner | string
): Point => {
  return {
    x: corner.endsWith("e") ? bounds.maxX : bounds.minX,
    y: corner.startsWith("s") ? bounds.maxY : bounds.minY,
  };
};

export const getResizeAnchorFromBounds = (
  bounds: BoundsEdges,
  direction: ResizeDirection
): Point => {
  return getCornerPointFromBounds(bounds, getResizeCorner(direction, true));
};

export const getScaledGroupNodeUpdate = (
  node: ScalableNode,
  bbox: BoundsEdges | null | undefined,
  anchor: Point,
  scale: number
) => {
  if (node.type === "shape") {
    return {
      ...getScaledEffectsUpdate(node, scale),
      height: round(Math.max(1, node.height * scale), 2),
      appearance: scaleAppearanceStrokes(getNodeAppearance(node), scale),
      transform: {
        x: round(anchor.x + (getNodeX(node) - anchor.x) * scale, 2),
        y: round(anchor.y + (getNodeY(node) - anchor.y) * scale, 2),
      },
      width: round(Math.max(1, node.width * scale), 2),
    };
  }

  if (node.type === "image") {
    return {
      ...getScaledImageNodeUpdate(node, scale),
      transform: {
        x: round(anchor.x + (getNodeX(node) - anchor.x) * scale, 2),
        y: round(anchor.y + (getNodeY(node) - anchor.y) * scale, 2),
      },
    };
  }

  if (node.type === "path" || node.type === "vector") {
    const localCenter = bbox ? getLocalBoundsCenter(bbox) : null;
    const nextWorldCenter =
      bbox && localCenter
        ? {
            x:
              anchor.x +
              (getNodeRotationCenter(node, bbox).x - anchor.x) * scale,
            y:
              anchor.y +
              (getNodeRotationCenter(node, bbox).y - anchor.y) * scale,
          }
        : null;

    return {
      transform: {
        scaleX: round((node.transform.scaleX ?? 1) * scale, 4),
        scaleY: round((node.transform.scaleY ?? 1) * scale, 4),
        x: round(
          nextWorldCenter && localCenter
            ? nextWorldCenter.x - localCenter.x
            : anchor.x + (getNodeX(node) - anchor.x) * scale,
          2
        ),
        y: round(
          nextWorldCenter && localCenter
            ? nextWorldCenter.y - localCenter.y
            : anchor.y + (getNodeY(node) - anchor.y) * scale,
          2
        ),
      },
    };
  }

  return {
    ...getScaledEffectsUpdate(node, scale),
    fontSize: round(Math.max(1, node.fontSize * scale), 2),
    appearance: scaleAppearanceStrokes(getNodeAppearance(node), scale),
    tracking: node.tracking,
    transform: {
      x: round(anchor.x + (getNodeX(node) - anchor.x) * scale, 2),
      y: round(anchor.y + (getNodeY(node) - anchor.y) * scale, 2),
    },
    warp: getScaledWarp(node.warp, scale),
  };
};

export const getScaledPathEditingNodeUpdate = (
  node: ScalableNode,
  bbox: BoundsEdges | null | undefined,
  anchor: Point,
  scale: number
) => {
  if (node.type !== "text") {
    return getScaledGroupNodeUpdate(node, bbox, anchor, scale);
  }

  return {
    tracking: node.tracking,
    transform: {
      x: round(anchor.x + (getNodeX(node) - anchor.x) * scale, 2),
      y: round(anchor.y + (getNodeY(node) - anchor.y) * scale, 2),
    },
    warp: getScaledWarp(node.warp, scale),
  };
};

export const getResizedNodeUpdate = (
  node: ScalableNode,
  bbox: BoundsEdges,
  anchor: Point,
  scale: number,
  direction: ResizeDirection
) => {
  const fixedCorner = getCornerPointFromBounds(
    bbox,
    getResizeCorner(direction, true)
  );
  const localCenter = getLocalBoundsCenter(bbox);
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;
  const scaledCenter = {
    x: localCenter.x * scale,
    y: localCenter.y * scale,
  };
  const scaledFixedCorner = {
    x: fixedCorner.x * scale,
    y: fixedCorner.y * scale,
  };
  const rotatedOffset = rotateVector(
    {
      x: (scaledFixedCorner.x - scaledCenter.x) * scaleX,
      y: (scaledFixedCorner.y - scaledCenter.y) * scaleY,
    },
    getNodeRotation(node) || 0
  );

  const transform = {
    x: round(anchor.x - scaledCenter.x - rotatedOffset.x, 2),
    y: round(anchor.y - scaledCenter.y - rotatedOffset.y, 2),
  };

  if (node.type === "shape") {
    return {
      ...getScaledEffectsUpdate(node, scale),
      height: round(Math.max(1, node.height * scale), 2),
      appearance: scaleAppearanceStrokes(getNodeAppearance(node), scale),
      transform,
      width: round(Math.max(1, node.width * scale), 2),
    };
  }

  if (node.type === "image") {
    return {
      ...getScaledImageNodeUpdate(node, scale),
      transform,
    };
  }

  if (node.type === "path" || node.type === "vector") {
    const nextScaleX = round((node.transform.scaleX ?? 1) * scale, 4);
    const nextScaleY = round((node.transform.scaleY ?? 1) * scale, 4);
    const nextRotatedOffset = rotateVector(
      {
        x: (fixedCorner.x - localCenter.x) * nextScaleX,
        y: (fixedCorner.y - localCenter.y) * nextScaleY,
      },
      getNodeRotation(node) || 0
    );

    return {
      transform: {
        scaleX: nextScaleX,
        scaleY: nextScaleY,
        x: round(anchor.x - localCenter.x - nextRotatedOffset.x, 2),
        y: round(anchor.y - localCenter.y - nextRotatedOffset.y, 2),
      },
    };
  }

  return {
    ...getScaledEffectsUpdate(node, scale),
    fontSize: round(Math.max(1, node.fontSize * scale), 2),
    appearance: scaleAppearanceStrokes(getNodeAppearance(node), scale),
    tracking: node.tracking,
    transform,
    warp: getScaledWarp(node.warp, scale),
  };
};

export const getScaledImageNodeUpdate = (
  node: Pick<
    ImageNodeDocument,
    "baseHeight" | "baseWidth" | "baseX" | "baseY" | "height" | "width"
  >,
  scaleX: number,
  scaleY = scaleX
) => ({
  baseHeight: round(Math.max(1, (node.baseHeight ?? node.height) * scaleY), 2),
  baseWidth: round(Math.max(1, (node.baseWidth ?? node.width) * scaleX), 2),
  baseX: round((node.baseX ?? 0) * scaleX, 2),
  baseY: round((node.baseY ?? 0) * scaleY, 2),
  height: round(Math.max(1, node.height * scaleY), 2),
  width: round(Math.max(1, node.width * scaleX), 2),
});
