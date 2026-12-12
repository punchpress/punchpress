import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { getLayerEditableContours } from "./layer-contour-list-row";

export const isContainerLayerNode = (node) => {
  return (
    node?.type === "artboard" ||
    node?.type === "group" ||
    node?.type === "vector"
  );
};

export const getDisplayedChildIds = (editor, parentId = ROOT_PARENT_ID) => {
  return [...editor.getChildNodeIds(parentId)].reverse();
};

export const getEditableContourCount = (node) => {
  return getLayerEditableContours(node).length;
};
