import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  type Bounds,
  isArtboardNode,
  isContainerNode,
  isGroupNode,
  type NodeEditCapabilities,
} from "../../nodes";
import { getSelectionGhostPreview } from "./selection-ghost";

export { getHoveredNodePreview } from "./hover-preview-query";

const getVisibleSelectedNodeIds = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  return nodeIds.filter((nodeId) => {
    return (
      editor.nodes.isEffectivelyVisible(nodeId) &&
      Boolean(editor.nodes.getFrame(nodeId))
    );
  });
};

interface TransformFlagsInput {
  activeTool: string;
  editingNodeId: string | null;
  hasArtboardSelection: boolean;
  hasGroupSelection: boolean;
  isPathEditingSelection: boolean;
  isTextPathPositioning: boolean;
  selectedBounds: Bounds | null;
  selectedEditCapabilities: NodeEditCapabilities | null;
  selectedNode: NodeDocument | null;
}

const getTransformFlags = ({
  activeTool,
  editingNodeId,
  hasArtboardSelection,
  hasGroupSelection,
  isPathEditingSelection,
  isTextPathPositioning,
  selectedBounds,
  selectedEditCapabilities,
  selectedNode,
}: TransformFlagsInput) => {
  const canTransform =
    activeTool === "pointer" ||
    (activeTool === "node" &&
      isPathEditingSelection &&
      selectedEditCapabilities?.pathEditingOverlayMode === "keep-transform");

  if (isArtboardNode(selectedNode)) {
    return {
      isDraggable: false,
      isResizable: Boolean(canTransform && selectedNode && !editingNodeId),
      isRotatable: false,
    };
  }

  if (isPathEditingSelection) {
    return {
      isDraggable: Boolean(
        canTransform && selectedNode && !editingNodeId && !isTextPathPositioning
      ),
      isResizable: Boolean(
        canTransform &&
        selectedNode &&
        selectedEditCapabilities &&
        !editingNodeId &&
        !isTextPathPositioning
      ),
      isRotatable: false,
    };
  }

  return {
    isDraggable: Boolean(
      canTransform &&
      Boolean(selectedNode || hasGroupSelection) &&
      !editingNodeId
    ),
    isResizable: Boolean(
      canTransform &&
      (hasGroupSelection ? selectedBounds : selectedNode) &&
      (hasGroupSelection || (selectedNode && selectedEditCapabilities)) &&
      !editingNodeId
    ),
    isRotatable: Boolean(
      canTransform &&
      !hasArtboardSelection &&
      (hasGroupSelection ? selectedBounds : selectedEditCapabilities) &&
      !editingNodeId
    ),
  };
};

export const getCanvasTransformOverlayState = (editor: Editor) => {
  const state = editor.getState();

  if (!(
    (state.activeTool === "pointer" || state.activeTool === "node") &&
    !state.editingNodeId &&
    !state.isTextPathPositioning
  )) {
    return null;
  }

  const visibleSelectedNodeIds = getVisibleSelectedNodeIds(editor);
  const effectiveSelectedNodeIds = editor.nodes
    .getEffectiveSelectionIds(state.selectedNodeIds)
    .filter((nodeId: string) => editor.nodes.isEffectivelyVisible(nodeId));
  const selectedNode =
    visibleSelectedNodeIds.length === 1
      ? editor.nodes.get(visibleSelectedNodeIds[0])
      : null;
  const selectedEditCapabilities = selectedNode?.id
    ? editor.nodes.getEditCapabilities(selectedNode.id)
    : null;
  const selectedBounds = editor.selection.getBounds(effectiveSelectedNodeIds);
  const hasArtboardSelection = visibleSelectedNodeIds.some((nodeId) => {
    return editor.nodes.isArtboard(nodeId);
  });
  const hasGroupSelection =
    effectiveSelectedNodeIds.length > 1 ||
    Boolean(selectedNode?.id && isGroupNode(selectedNode));
  const isPathEditingSelection = Boolean(
    !hasGroupSelection &&
    selectedNode?.id &&
    state.pathEditingNodeId === selectedNode.id
  );
  const { isDraggable, isResizable, isRotatable } = getTransformFlags({
    activeTool: state.activeTool,
    editingNodeId: state.editingNodeId,
    hasArtboardSelection,
    hasGroupSelection,
    isPathEditingSelection,
    isTextPathPositioning: state.isTextPathPositioning,
    selectedBounds,
    selectedEditCapabilities,
    selectedNode,
  });

  if (
    isPathEditingSelection &&
    selectedEditCapabilities?.pathEditingOverlayMode === "replace-transform"
  ) {
    return null;
  }

  if (
    state.activeTool === "node" &&
    !(
      isPathEditingSelection &&
      selectedEditCapabilities?.pathEditingOverlayMode === "keep-transform"
    )
  ) {
    return null;
  }

  let mode: "multi" | "single" | null = null;

  if (hasGroupSelection) {
    mode = visibleSelectedNodeIds.length > 0 ? "multi" : null;
  } else if (selectedNode?.id) {
    mode = "single";
  }

  if (!mode) {
    return null;
  }

  return {
    isDraggable,
    isResizable,
    isRotatable,
    mode,
    nodeIds: visibleSelectedNodeIds,
    selectedGroupNodeId:
      selectedNode && isContainerNode(selectedNode) ? selectedNode.id : null,
    selectedNodeId: selectedNode?.id || null,
    selectionGhost: selectedNode?.id
      ? getSelectionGhostPreview(editor, selectedNode.id)
      : null,
  };
};

export const getTextPathOverlayState = (editor: Editor) => {
  const state = editor.getState();

  if (state.editingNodeId) {
    return null;
  }

  const selectedIds = editor.selection.ids;

  if (selectedIds.length !== 1) {
    return null;
  }

  const node = editor.nodes.get(selectedIds[0]);

  if (
    node?.type !== "text" ||
    !editor.nodes.isEffectivelyVisible(node.id) ||
    !editor.nodes.getFrame(node.id)
  ) {
    return null;
  }

  const visibleSelectedNodeIds = selectedIds;

  const geometry = editor.nodes.getGeometry(node.id);

  if (!geometry?.guide) {
    return null;
  }

  return {
    geometry,
    isPathEditing: state.pathEditingNodeId === node.id,
    isTextPathPositioning: state.isTextPathPositioning,
    isSelectionRotating: state.isSelectionRotating,
    node,
    previewDelta:
      editor.nodes.getSelectionPreviewDelta(visibleSelectedNodeIds) || null,
  };
};

export const getVectorPathOverlayState = (editor: Editor) => {
  const state = editor.getState();

  if (state.editingNodeId || !state.pathEditingNodeId) {
    return null;
  }

  const editablePathSession = editor.nodes.getEditablePathSession(
    state.pathEditingNodeId
  );

  if (editablePathSession?.backend !== "vector-path") {
    return null;
  }

  const node = editor.nodes.get(editablePathSession.nodeId);

  if (!(node && editor.nodes.isEffectivelyVisible(node.id))) {
    return null;
  }

  const geometry = editor.nodes.getGeometry(node.id);

  if (!geometry?.bbox) {
    return null;
  }

  const penPreview = editor.tools.getPenPreviewState();
  const penHover = editor.tools.getPenHoverState();

  return {
    editablePathSession,
    geometry,
    isPathEditing: true,
    node,
    penHover:
      !state.spacePressed && penHover?.nodeId === node.id ? penHover : null,
    penPreview:
      !state.spacePressed &&
      penPreview?.nodeId === node.id &&
      penPreview.kind === "segment"
        ? penPreview
        : null,
    previewDelta: editor.nodes.getSelectionPreviewDelta([node.id]) || null,
  };
};
