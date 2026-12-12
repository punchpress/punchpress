import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { SvgElement } from "../../appearance/appearance-elements";
import type { Bounds } from "../../appearance/appearance-types";
import type { HasTransform } from "../../nodes/primitives/geometry-types";
import { format } from "../../nodes/primitives/math";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../../nodes/text/model";
import type { ExportContext } from "./export-context";

export const getImageElement = (
  node: ImageNodeDocument,
  context: ExportContext
): SvgElement => {
  const href =
    node.src && context.resolveAssetHref
      ? context.resolveAssetHref(node.src, node.mimeType)
      : node.src;

  return {
    attributes: {
      x: "0",
      y: "0",
      width: format(node.width),
      height: format(node.height),
      overflow: "hidden",
    },
    children: href
      ? [
          {
            attributes: {
              href,
              x: format(node.baseX ?? 0),
              y: format(node.baseY ?? 0),
              width: format(node.baseWidth ?? node.width),
              height: format(node.baseHeight ?? node.height),
              preserveAspectRatio: "none",
            },
            key: "image",
            tag: "image",
          },
        ]
      : [],
    key: node.id,
    tag: "svg",
  };
};

export const getLeafFrame = (
  node: HasTransform,
  bbox: Bounds,
  context: ExportContext
) => {
  const translate = `translate(${format(getNodeX(node) - context.offsetX)} ${format(
    getNodeY(node) - context.offsetY
  )})`;
  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (!(rotation || scaleX !== 1 || scaleY !== 1)) {
    return translate;
  }

  const centerX = (bbox.minX + bbox.maxX) / 2;
  const centerY = (bbox.minY + bbox.maxY) / 2;

  return [
    translate,
    `translate(${format(centerX)} ${format(centerY)})`,
    rotation ? `rotate(${format(rotation)})` : "",
    scaleX !== 1 || scaleY !== 1
      ? `scale(${format(scaleX)} ${format(scaleY)})`
      : "",
    `translate(${format(-centerX)} ${format(-centerY)})`,
  ]
    .filter(Boolean)
    .join(" ");
};

export const shiftBounds = (
  bounds: Bounds,
  dx: number,
  dy: number
): Bounds => ({
  ...bounds,
  maxX: bounds.maxX + dx,
  maxY: bounds.maxY + dy,
  minX: bounds.minX + dx,
  minY: bounds.minY + dy,
});
