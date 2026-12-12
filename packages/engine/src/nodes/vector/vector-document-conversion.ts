import type { NodeDocument } from "@punchpress/punch-schema";
import { normalizePathNodeContours } from "../path/path-contours";
import {
  expandContourOwnedVectorNode,
  isContourOwnedVector,
} from "./vector-contour-expansion";
import type { ContourOwnedVectorNode } from "./vector-types";

const expandVectorNodes = (
  nodes: readonly (NodeDocument | ContourOwnedVectorNode)[]
): NodeDocument[] => {
  return nodes.flatMap((node) => {
    return isContourOwnedVector(node)
      ? expandContourOwnedVectorNode(node)
      : [normalizePathNodeContours(node)];
  });
};

export const toInternalEditorNodes = (
  nodes: readonly (NodeDocument | ContourOwnedVectorNode)[]
): NodeDocument[] => {
  return expandVectorNodes(nodes);
};

export const toSerializableDocumentNodes = (
  nodes: readonly (NodeDocument | ContourOwnedVectorNode)[]
): NodeDocument[] => {
  return expandVectorNodes(nodes);
};
