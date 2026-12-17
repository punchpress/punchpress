import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { round } from "../../math";

type ImageBounds = Pick<
  ImageNodeDocument,
  | "height"
  | "width"
  | "baseHeight"
  | "baseWidth"
  | "baseX"
  | "baseY"
  | "writableHeight"
  | "writableWidth"
  | "writableX"
  | "writableY"
>;

export const getScaledImageNodeUpdate = (
  node: ImageBounds,
  scaleX: number,
  scaleY = scaleX
) => ({
  ...scaleWritableBounds(node, scaleX, scaleY),
  baseHeight: round(Math.max(1, (node.baseHeight ?? node.height) * scaleY), 2),
  baseWidth: round(Math.max(1, (node.baseWidth ?? node.width) * scaleX), 2),
  baseX: round((node.baseX ?? 0) * scaleX, 2),
  baseY: round((node.baseY ?? 0) * scaleY, 2),
  height: round(Math.max(1, node.height * scaleY), 2),
  width: round(Math.max(1, node.width * scaleX), 2),
});

const scaleWritableBounds = (
  node: ImageBounds,
  scaleX: number,
  scaleY: number
) => {
  const { writableHeight, writableWidth, writableX, writableY } = node;
  if (
    writableHeight === undefined ||
    writableWidth === undefined ||
    writableX === undefined ||
    writableY === undefined
  ) {
    return {};
  }
  return {
    writableHeight: round(Math.max(1, writableHeight * scaleY), 2),
    writableWidth: round(Math.max(1, writableWidth * scaleX), 2),
    writableX: round(writableX * scaleX, 2),
    writableY: round(writableY * scaleY, 2),
  };
};
