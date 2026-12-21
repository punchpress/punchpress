import type { Editor } from "@punchpress/engine";

export const layerControlTarget = ({ nodes }: Editor) => {
  const layer = nodes.activeLayer;
  return layer &&
    !nodes.isLocked(layer.id) &&
    layer.type !== "empty" &&
    layer.type !== "artboard" &&
    nodes.get(layer.parentId)?.type !== "vector"
    ? layer
    : null;
};
