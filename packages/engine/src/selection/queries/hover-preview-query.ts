import type { Editor } from "../../editor";

export const getHoveredNodePreview = (editor: Editor) => {
  const state = editor.getState();
  const hoveredNodeId = state.hoveredNodeId;
  const canShowHoverPreview =
    editor.tools.active === "pointer" ||
    (editor.tools.active === "node" &&
      Boolean(editor.tools.pathEditing.nodeId));

  if (
    state.spacePressed ||
    !canShowHoverPreview ||
    editor.tools.textEditing.nodeId ||
    state.isHoveringSuppressed ||
    !hoveredNodeId
  ) {
    return null;
  }

  const node = editor.nodes.get(hoveredNodeId);

  if (!(node && editor.nodes.isEffectivelyVisible(node.id))) {
    return null;
  }

  if (!editor.tools.pathEditing.nodeId) {
    if (editor.selection.ids.includes(hoveredNodeId)) {
      return null;
    }

    const frame =
      editor.nodes.getSelectionTransformFrame([node.id], {
        includePreview: false,
      }) || editor.nodes.getFrame(node.id);

    if (!frame) {
      return null;
    }

    return {
      bounds: frame.bounds,
      kind: "bounds" as const,
      transform: frame.transform,
    };
  }

  const visualOwnerNodeId = editor.tools.pathEditing.getVisualOwnerNodeId(
    editor.tools.pathEditing.nodeId
  );

  if (
    hoveredNodeId === editor.tools.pathEditing.nodeId ||
    hoveredNodeId === visualOwnerNodeId
  ) {
    return null;
  }

  const geometry = editor.nodes.getRenderGeometry(node.id);
  const frame = editor.nodes.getRenderFrame(node.id);

  if (!(geometry?.paths?.length && geometry.bbox && frame?.bounds)) {
    return null;
  }

  return {
    bbox: geometry.bbox,
    bounds: frame.bounds,
    kind: "path" as const,
    paths: geometry.paths,
    transform: frame.transform,
  };
};
