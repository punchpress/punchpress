import type { NodeDocument } from "@punchpress/punch-schema";

export const SHAPE_NODE_PROPERTY_IDS = [
  "appearance",
  "cornerRadius",
  "opacity",
  "x",
  "y",
  "width",
  "height",
  "shape",
];

export const supportsShapeProperty = (
  node: NodeDocument | null | undefined,
  propertyId: string
) => {
  if (!(node?.type === "shape")) {
    return false;
  }

  if (propertyId === "cornerRadius") {
    return node.shape === "polygon" || node.shape === "star";
  }

  return SHAPE_NODE_PROPERTY_IDS.includes(propertyId);
};
