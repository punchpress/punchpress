import type { Editor } from "@punchpress/engine";
import type { PathNodeDocument } from "@punchpress/punch-schema";

const getCanvasNodeElementsAtPoint = (
  clientX: number,
  clientY: number
): HTMLElement[] => {
  if (typeof document === "undefined") {
    return [];
  }

  const seenNodeIds = new Set<string>();

  return document.elementsFromPoint(clientX, clientY).flatMap((element) => {
    const nodeElement =
      element instanceof Element
        ? element.closest(".canvas-node[data-node-id]")
        : null;
    const nodeId =
      nodeElement instanceof HTMLElement ? nodeElement.dataset.nodeId : null;

    if (!(nodeElement instanceof HTMLElement && nodeId)) {
      return [];
    }

    if (seenNodeIds.has(nodeId)) {
      return [];
    }

    seenNodeIds.add(nodeId);
    return [nodeElement];
  });
};

const getCanvasPoint = (editor: Editor, clientX: number, clientY: number) => {
  const viewer = editor.viewerRef;
  const host = editor.hostRef;

  if (!(viewer && host)) {
    return null;
  }

  const rect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.viewport.zoom,
  };
};

const isCanvasNodeHit = (
  editor: Editor,
  nodeId: string,
  canvasPoint: { x: number; y: number }
) => {
  return editor.nodes.hitTestPoint(nodeId, canvasPoint);
};

const isChildPathNodeHit = (
  editor: Editor,
  node: PathNodeDocument,
  canvasPoint: { x: number; y: number }
) => {
  return editor.nodes.hitTestPoint(node.id, canvasPoint);
};

const getVectorChildPathNodeIdAtPoint = (
  editor: Editor,
  nodeId: string,
  canvasPoint: { x: number; y: number }
) => {
  const childPathNodes = editor.nodes
    .getChildIds(nodeId)
    .map((childNodeId) => editor.nodes.get(childNodeId))
    .filter((childNode): childNode is PathNodeDocument => {
      return childNode?.type === "path";
    })
    .reverse();

  for (const childPathNode of childPathNodes) {
    if (isChildPathNodeHit(editor, childPathNode, canvasPoint)) {
      return childPathNode.id;
    }
  }

  return null;
};

const getDescendantLeafNodeIdAtPoint = (
  editor: Editor,
  nodeId: string,
  canvasPoint: { x: number; y: number }
) => {
  const descendantLeafNodeIds = editor.nodes
    .getDescendantLeafIds(nodeId)
    .reverse();

  for (const descendantNodeId of descendantLeafNodeIds) {
    if (
      editor.nodes.isEffectivelyVisible(descendantNodeId) &&
      editor.nodes.hitTestPoint(descendantNodeId, canvasPoint)
    ) {
      return descendantNodeId;
    }
  }

  return null;
};

export const getCanvasVectorChildPathNodeIdAtPoint = (
  editor: Editor,
  nodeId: string,
  clientX: number,
  clientY: number
) => {
  const canvasPoint = getCanvasPoint(editor, clientX, clientY);

  return canvasPoint
    ? getVectorChildPathNodeIdAtPoint(editor, nodeId, canvasPoint)
    : null;
};

export const getCanvasLeafNodeIdAtPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
) => {
  const canvasPoint = getCanvasPoint(editor, clientX, clientY);

  if (!canvasPoint) {
    return null;
  }

  for (const nodeElement of getCanvasNodeElementsAtPoint(clientX, clientY)) {
    const nodeId = nodeElement.dataset.nodeId;

    if (!(nodeId && isCanvasNodeHit(editor, nodeId, canvasPoint))) {
      continue;
    }

    return nodeId;
  }

  return null;
};

export const getCanvasDeepLeafNodeIdAtPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
) => {
  const canvasPoint = getCanvasPoint(editor, clientX, clientY);

  if (!canvasPoint) {
    return null;
  }

  for (const nodeElement of getCanvasNodeElementsAtPoint(clientX, clientY)) {
    const nodeId = nodeElement.dataset.nodeId;
    const node = nodeId ? editor.nodes.get(nodeId) : null;

    if (nodeId && (node?.type === "group" || node?.type === "vector")) {
      const childPathNodeId = getDescendantLeafNodeIdAtPoint(
        editor,
        nodeId,
        canvasPoint
      );

      if (childPathNodeId) {
        return childPathNodeId;
      }

      if (isCanvasNodeHit(editor, nodeId, canvasPoint)) {
        return nodeId;
      }
    }

    if (nodeId && isCanvasNodeHit(editor, nodeId, canvasPoint)) {
      return nodeId;
    }
  }

  return editor.selection.getBoundsNodeIdAtPoint(canvasPoint);
};
