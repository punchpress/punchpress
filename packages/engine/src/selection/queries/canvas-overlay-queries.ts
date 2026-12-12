import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { NodeEditCapabilities } from "../../nodes/node-capabilities-types";
import {
  isArtboardNode,
  isContainerNode,
  isGroupNode,
} from "../../nodes/node-tree";
import type { Bounds } from "../../nodes/primitives/geometry-types";
import { getSelectionGhostPreview } from "./selection-ghost";

const getVisibleSelectedNodeIds = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return nodeIds.filter((nodeId) => {
    return (
      editor.isNodeEffectivelyVisible(nodeId) &&
      Boolean(editor.getNodeFrame(nodeId))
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
      // Text path editing keeps transform chrome; dragging the text moves it.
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

export const getHoveredNodePreview = (editor: Editor) => {
  const state = editor.getState();
  const hoveredNodeId = state.hoveredNodeId;
  const canShowHoverPreview =
    editor.activeTool === "pointer" ||
    (editor.activeTool === "node" && Boolean(editor.pathEditingNodeId));

  if (
    state.spacePressed ||
    !canShowHoverPreview ||
    editor.editingNodeId ||
    state.isHoveringSuppressed ||
    !hoveredNodeId
  ) {
    return null;
  }

  const node = editor.getNode(hoveredNodeId);

  if (!(node && editor.isNodeEffectivelyVisible(node.id))) {
    return null;
  }

  if (!editor.pathEditingNodeId) {
    if (editor.selectedNodeIds.includes(hoveredNodeId)) {
      return null;
    }

    const frame =
      editor.getSelectionTransformFrame([node.id], { includePreview: false }) ||
      editor.getNodeFrame(node.id);

    if (!frame) {
      return null;
    }

    return {
      bounds: frame.bounds,
      kind: "bounds" as const,
      transform: frame.transform,
    };
  }

  const visualOwnerNodeId = editor.getPathEditingVisualOwnerNodeId(
    editor.pathEditingNodeId
  );

  if (
    hoveredNodeId === editor.pathEditingNodeId ||
    hoveredNodeId === visualOwnerNodeId
  ) {
    return null;
  }

  const geometry = editor.getNodeRenderGeometry(node.id);
  const frame = editor.getNodeRenderFrame(node.id);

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
  const effectiveSelectedNodeIds = editor
    .getEffectiveSelectionNodeIds(state.selectedNodeIds)
    .filter((nodeId: string) => editor.isNodeEffectivelyVisible(nodeId));
  const selectedNode =
    visibleSelectedNodeIds.length === 1
      ? editor.getNode(visibleSelectedNodeIds[0])
      : null;
  const selectedEditCapabilities = selectedNode?.id
    ? editor.getNodeEditCapabilities(selectedNode.id)
    : null;
  const selectedBounds = editor.getSelectionBounds(effectiveSelectedNodeIds);
  const hasArtboardSelection = visibleSelectedNodeIds.some((nodeId) => {
    return editor.isArtboardNode(nodeId);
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

  const visibleSelectedNodeIds = getVisibleSelectedNodeIds(editor);

  if (visibleSelectedNodeIds.length !== 1) {
    return null;
  }

  const node = editor.getNode(visibleSelectedNodeIds[0]);

  if (node?.type !== "text") {
    return null;
  }

  const geometry = editor.getNodeGeometry(node.id);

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
      editor.getSelectionPreviewDelta(visibleSelectedNodeIds) || null,
  };
};

export const getVectorPathOverlayState = (editor: Editor) => {
  const state = editor.getState();

  if (state.editingNodeId || !state.pathEditingNodeId) {
    return null;
  }

  const editablePathSession = editor.getEditablePathSession(
    state.pathEditingNodeId
  );

  if (editablePathSession?.backend !== "vector-path") {
    return null;
  }

  const node = editor.getNode(editablePathSession.nodeId);

  if (!(node && editor.isNodeEffectivelyVisible(node.id))) {
    return null;
  }

  const geometry = editor.getNodeGeometry(node.id);

  if (!geometry?.bbox) {
    return null;
  }

  const penPreview = editor.getPenPreviewState();
  const penHover = editor.getPenHoverState();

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
    previewDelta: editor.getSelectionPreviewDelta([node.id]) || null,
  };
};
