import {
  ROOT_PARENT_ID,
  type ShapeKindDocument,
  type ShapeNodeDocument,
} from "@punchpress/punch-schema";
import { createSolidAppearance } from "../../appearance/appearance-layers";
import { createId } from "../text/model";

const SHAPE_DEFAULTS: Record<
  ShapeKindDocument,
  { height: number; width: number }
> = {
  ellipse: {
    height: 180,
    width: 240,
  },
  polygon: {
    height: 180,
    width: 280,
  },
  star: {
    height: 240,
    width: 240,
  },
};

export const createDefaultShapeNode = (
  shape: ShapeKindDocument = "polygon"
): ShapeNodeDocument => {
  const size = SHAPE_DEFAULTS[shape] || SHAPE_DEFAULTS.polygon;

  return {
    cornerRadii: undefined,
    cornerRadius: 0,
    appearance: createSolidAppearance({ fill: "#000000" }),
    height: size.height,
    id: createId(),
    opacity: 1,
    parentId: ROOT_PARENT_ID,
    points: undefined,
    shape,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 2250,
      y: 2700,
    },
    type: "shape",
    visible: true,
    width: size.width,
  };
};
