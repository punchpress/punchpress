import type { PathNodeDocument } from "@punchpress/punch-schema";
import { getLeafEffectInk } from "../../appearance/effects/effect-ink";
import type { Bounds, HasTransform, Point } from "../primitives/geometry-types";
import { format } from "../primitives/math";
import { getBounds } from "../primitives/path-geometry";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../text/model";
import type { VectorPathGeometryLike } from "./vector-types";

export const getWorldBounds = (
  node: HasTransform,
  bbox: Bounds | null | undefined
): Bounds | null => {
  if (!bbox) {
    return null;
  }

  return {
    height: bbox.height,
    maxX: getNodeX(node) + bbox.maxX,
    maxY: getNodeY(node) + bbox.maxY,
    minX: getNodeX(node) + bbox.minX,
    minY: getNodeY(node) + bbox.minY,
    width: bbox.width,
  };
};

export const getTransformedPathPoint = (
  node: HasTransform,
  bbox: Bounds,
  point: Point
): Point => {
  const center = {
    x: (bbox.minX + bbox.maxX) / 2,
    y: (bbox.minY + bbox.maxY) / 2,
  };
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;
  const rotation = ((getNodeRotation(node) || 0) * Math.PI) / 180;
  const scaledPoint = {
    x: (point.x - center.x) * scaleX,
    y: (point.y - center.y) * scaleY,
  };

  return {
    x:
      getNodeX(node) +
      center.x +
      scaledPoint.x * Math.cos(rotation) -
      scaledPoint.y * Math.sin(rotation),
    y:
      getNodeY(node) +
      center.y +
      scaledPoint.x * Math.sin(rotation) +
      scaledPoint.y * Math.cos(rotation),
  };
};

export const unionBounds = (boundsList: readonly Bounds[]): Bounds | null => {
  const firstBounds = boundsList[0];

  if (!firstBounds) {
    return null;
  }

  return boundsList.slice(1).reduce(
    (bounds, currentBounds) => ({
      height:
        Math.max(bounds.maxY, currentBounds.maxY) -
        Math.min(bounds.minY, currentBounds.minY),
      maxX: Math.max(bounds.maxX, currentBounds.maxX),
      maxY: Math.max(bounds.maxY, currentBounds.maxY),
      minX: Math.min(bounds.minX, currentBounds.minX),
      minY: Math.min(bounds.minY, currentBounds.minY),
      width:
        Math.max(bounds.maxX, currentBounds.maxX) -
        Math.min(bounds.minX, currentBounds.minX),
    }),
    firstBounds
  );
};

export const buildNodeSvgTransform = (
  node: HasTransform,
  bbox: Bounds | null | undefined
) => {
  const transforms: string[] = [];
  const x = getNodeX(node) || 0;
  const y = getNodeY(node) || 0;

  if (x || y) {
    transforms.push(`translate(${format(x)} ${format(y)})`);
  }

  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (!(bbox && (rotation || scaleX !== 1 || scaleY !== 1))) {
    return transforms.length > 0 ? transforms.join(" ") : null;
  }

  const centerX = (bbox.minX + bbox.maxX) / 2;
  const centerY = (bbox.minY + bbox.maxY) / 2;

  transforms.push(`translate(${format(centerX)} ${format(centerY)})`);

  if (rotation) {
    transforms.push(`rotate(${format(rotation)})`);
  }

  if (scaleX !== 1 || scaleY !== 1) {
    transforms.push(`scale(${format(scaleX)} ${format(scaleY)})`);
  }

  transforms.push(`translate(${format(-centerX)} ${format(-centerY)})`);

  return transforms.join(" ");
};

export const getTransformedInk = (
  pathNode: PathNodeDocument,
  geometry: VectorPathGeometryLike
) => {
  const ink = getLeafEffectInk(pathNode, geometry);

  if (!(ink && geometry?.bbox)) {
    return null;
  }

  const corners = [
    { x: ink.minX, y: ink.minY },
    { x: ink.maxX, y: ink.minY },
    { x: ink.maxX, y: ink.maxY },
    { x: ink.minX, y: ink.maxY },
  ].map((point) => getTransformedPathPoint(pathNode, geometry.bbox, point));

  return getBounds([{ closed: true, points: corners }]);
};
