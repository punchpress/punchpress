import type { Editor } from "@punchpress/engine";

const artboardIdsByNodes = new WeakMap<readonly unknown[], string[]>();

export const selectArtboardIds = (editor: Editor): string[] => {
  const nodes = editor.nodes.all;
  let artboardIds = artboardIdsByNodes.get(nodes);

  if (!artboardIds) {
    artboardIds = nodes
      .filter((node) => node.type === "artboard")
      .filter((node) => editor.nodes.isEffectivelyVisible(node.id))
      .map((node) => node.id);
    artboardIdsByNodes.set(nodes, artboardIds);
  }

  return artboardIds;
};

export const CHECKER_SCREEN_PX = 16;

export const selectArtboard = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);
  const bounds = editor.nodes.getRenderFrame(nodeId)?.bounds;

  if (!(node?.type === "artboard" && bounds)) {
    return null;
  }

  const drag = editor.selection.preview.drag;
  const previewDelta = drag?.nodeIds?.includes(nodeId)
    ? (drag.delta ?? { x: 0, y: 0 })
    : { x: 0, y: 0 };

  return {
    background: node.background,
    height: bounds.height,
    minX: bounds.minX + previewDelta.x,
    minY: bounds.minY + previewDelta.y,
    name: node.name,
    selected: editor.selection.isSelected(nodeId),
    width: bounds.width,
  };
};
