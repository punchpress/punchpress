import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import { hasPointerMovedAtLeast } from "@/editor-react/pointer-gesture";
import { recordPerfSpan } from "@/performance/telemetry";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../canvas-gesture-events";
import { getCanvasDeepLeafNodeIdAtPoint } from "../canvas-overlay/vector-path/canvas-node-hit-target";

export { startCanvasNodeDragSession } from "./node-drag-session";

type EditorNode = NonNullable<ReturnType<Editor["nodes"]["get"]>>;

export const getCanvasPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
) => {
  const viewer = editor.viewerRef;
  const host = editor.hostRef;

  if (!(viewer && host)) {
    return { x: 0, y: 0 };
  }

  const rect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.viewport.zoom,
  };
};

export const recordPointerHandlerSpan = (label: string, startMs: number) => {
  const endMs = performance.now();

  recordPerfSpan({
    depth: 0,
    durationMs: Math.max(0, endMs - startMs),
    endMs,
    label,
    startMs,
  });
};

export const shouldStartNodeDrag = ({
  editor,
  event,
  isSelectionTargetSelected,
  node,
  nodeEditCapabilities,
}: {
  editor: Editor;
  event: { altKey: boolean; shiftKey: boolean };
  isSelectionTargetSelected: boolean;
  node: EditorNode;
  nodeEditCapabilities?: { hasExpandedHitBounds?: boolean } | null;
}) => {
  const pathEditingNodeId = editor.tools.pathEditing.nodeId;
  const shouldDragSelectedPathNode = Boolean(
    isSelectionTargetSelected && nodeEditCapabilities?.hasExpandedHitBounds
  );
  const canDirectDragSelectedNode = Boolean(
    isSelectionTargetSelected &&
    (pathEditingNodeId !== node.id ||
      !nodeEditCapabilities?.hasExpandedHitBounds)
  );

  return Boolean(
    !event.shiftKey &&
    (!isSelectionTargetSelected ||
      canDirectDragSelectedNode ||
      shouldDragSelectedPathNode ||
      event.altKey)
  );
};

export const shouldDirectEnterPathEditing = ({
  editor,
  event,
  nodeId,
}: {
  editor: Editor;
  event: { altKey: boolean; shiftKey: boolean };
  nodeId: string;
}) => {
  if (
    event.shiftKey ||
    event.altKey ||
    editor.tools.active !== "pointer" ||
    !editor.tools.pathEditing.nodeId
  ) {
    return false;
  }

  if (editor.tools.pathEditing.sharesVisualOwner(nodeId)) {
    return false;
  }

  return editor.tools.pathEditing.canStart(nodeId);
};

export const getCanvasInteractionNodeId = (
  editor: Editor,
  activeTool: string,
  nodeId: string,
  event: { clientX: number; clientY: number }
) => {
  const node = editor.nodes.get(nodeId);
  const deepNodeId = getCanvasDeepLeafNodeIdAtPoint(
    editor,
    event.clientX,
    event.clientY
  );

  if (
    !(
      activeTool === "node" ||
      editor.selection.focusedGroupId ||
      editor.tools.pathEditing.nodeId
    ) &&
    (node?.type === "group" || node?.type === "vector")
  ) {
    return deepNodeId;
  }

  if (deepNodeId) return deepNodeId;
  if (activeTool !== "pointer" || editor.tools.pathEditing.nodeId)
    return nodeId;

  const point = getCanvasPoint(editor, event.clientX, event.clientY);
  return editor.selection.canPickAt(nodeId, point) ? nodeId : null;
};

export const getCanvasHoverNodeId = (
  editor: Editor,
  event: { clientX: number; clientY: number },
  _nodeId: string
) => {
  const deepNodeId = getCanvasDeepLeafNodeIdAtPoint(
    editor,
    event.clientX,
    event.clientY
  );

  return deepNodeId
    ? editor.nodes.getSelectionTargetId(deepNodeId) || deepNodeId
    : null;
};

export const clearSelectionFromUnpaintedNodeHit = ({
  activeTool,
  editor,
  event,
}: {
  activeTool: string;
  editor: Editor;
  event: { preventDefault: () => void; stopPropagation: () => void };
}) => {
  if (activeTool !== "pointer") {
    return false;
  }

  event.preventDefault();
  event.stopPropagation();
  editor.selection.clear();

  return true;
};

export const shouldIgnoreCanvasNodePointerDown = ({
  activeTool,
  event,
  spacePressed,
}: {
  activeTool: string;
  event: { button: number };
  spacePressed: boolean;
}) => event.button !== 0 || spacePressed || activeTool === "hand";

export const shouldDeferNodeToolIdleSelection = (
  editor: Editor,
  activeTool: string
) => activeTool === "node" && !editor.tools.pathEditing.nodeId;

export const handleNodeToolIdlePointerDown = ({
  activeTool,
  editor,
  event,
  nodeId,
  spacePressed,
}: {
  activeTool: string;
  editor: Editor;
  event: ReactPointerEvent<HTMLElement>;
  nodeId: string;
  spacePressed: boolean;
}) => {
  if (
    event.detail >= 2 ||
    spacePressed ||
    activeTool !== "node" ||
    editor.tools.pathEditing.nodeId
  ) {
    return;
  }

  const startClientPoint = { x: event.clientX, y: event.clientY };
  const interactionNodeId = getCanvasInteractionNodeId(
    editor,
    activeTool,
    nodeId,
    event
  );
  const node = interactionNodeId ? editor.nodes.get(interactionNodeId) : null;

  if (!node) {
    return;
  }

  let didMove = false;
  const handlePointerMove = (moveEvent: GesturePointer) => {
    if (
      hasPointerMovedAtLeast(
        startClientPoint,
        { x: moveEvent.clientX, y: moveEvent.clientY },
        "selectionDrag"
      )
    ) {
      didMove = true;
    }
  };
  const handlePointerEnd = (upEvent: GesturePointer) => {
    if (didMove || editor.tools.pathEditing.nodeId) {
      return;
    }

    editor.tools.dispatchNodePointerDown({
      event: upEvent,
      node,
      point: getCanvasPoint(editor, startClientPoint.x, startClientPoint.y),
    });
  };

  attachCanvasGestureEvents({
    onFinish: handlePointerEnd,
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};
