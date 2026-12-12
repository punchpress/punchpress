import type { NodeDocument } from "@punchpress/punch-schema";
import { ARTBOARD_NODE_PROPERTY_IDS } from "./artboard/artboard-property-support";
import { GROUP_NODE_PROPERTY_IDS } from "./group/group-property-support";
import { IMAGE_NODE_PROPERTY_IDS } from "./image/image-property-support";
import {
  SHAPE_NODE_PROPERTY_IDS,
  supportsShapeProperty,
} from "./shape/shape-property-support";
import { TEXT_NODE_PROPERTY_IDS } from "./text/text-property-support";
import { VECTOR_NODE_PROPERTY_IDS } from "./vector/vector-property-support";

const NODE_PROPERTY_IDS: Record<string, readonly string[]> = {
  artboard: ARTBOARD_NODE_PROPERTY_IDS,
  group: GROUP_NODE_PROPERTY_IDS,
  image: IMAGE_NODE_PROPERTY_IDS,
  path: VECTOR_NODE_PROPERTY_IDS,
  shape: SHAPE_NODE_PROPERTY_IDS,
  text: TEXT_NODE_PROPERTY_IDS,
  vector: [],
};

export const getNodePropertyIds = (node: NodeDocument | null | undefined) => {
  if (!node) {
    return [];
  }

  return NODE_PROPERTY_IDS[node.type] || [];
};

export const supportsNodeProperty = (
  node: NodeDocument | null | undefined,
  propertyId: string
) => {
  if (node?.type === "shape") {
    return supportsShapeProperty(node, propertyId);
  }

  return getNodePropertyIds(node).includes(propertyId);
};
