import { type Editor, isEditableCurveNode } from "@punchpress/engine";
import { getHostRectFromNodeFrame } from "../canvas-overlay-geometry";
import {
  getNodePathHostPreview,
  type NodePathHostPreview,
} from "../visuals/node-path-preview";

export interface MarqueeClientRect {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

export interface MarqueeSourceRect {
  bottom?: number;
  height?: number;
  left?: number;
  right?: number;
  top?: number;
  width?: number;
  x?: number;
  y?: number;
}

export interface MarqueeSelectEventLike {
  rect?: MarqueeSourceRect;
  selected?: readonly Element[];
}

export type MarqueeCandidatePreviewData =
  | (NodePathHostPreview & { kind: "path" })
  | {
      kind: "bounds";
      nodeId: string;
      rect: {
        height: number;
        left: number;
        top: number;
        transform?: string;
        width: number;
      };
    };

export const getUniqueNodeIds = (
  nodeIds: readonly (string | null | undefined)[]
) =>
  nodeIds
    .filter((nodeId): nodeId is string => Boolean(nodeId))
    .filter((nodeId, index, values) => values.indexOf(nodeId) === index);

const getNodeIdsFromSelectedTargets = (targets?: readonly Element[]) =>
  getUniqueNodeIds(
    (targets || []).map((target) =>
      target instanceof HTMLElement ? target.dataset.nodeId || null : null
    )
  );

const getCanvasPoint = (editor: Editor, clientX: number, clientY: number) => {
  const host = editor.hostRef;
  const viewer = editor.viewerRef;

  if (!(host && viewer && editor.zoom > 0)) {
    return null;
  }

  const hostRect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - hostRect.left) / editor.zoom,
    y: viewer.getScrollTop() + (clientY - hostRect.top) / editor.zoom,
  };
};

const getMarqueeClientRect = (
  event: MarqueeSelectEventLike,
  fallbackRect: MarqueeClientRect | null = null
): MarqueeClientRect | null => {
  const sourceRect: MarqueeSourceRect | undefined = fallbackRect || event.rect;

  if (!sourceRect) {
    return null;
  }

  const left = sourceRect.left ?? sourceRect.x;
  const top = sourceRect.top ?? sourceRect.y;
  const right =
    sourceRect.right ??
    (typeof left === "number" && typeof sourceRect.width === "number"
      ? left + sourceRect.width
      : undefined);
  const bottom =
    sourceRect.bottom ??
    (typeof top === "number" && typeof sourceRect.height === "number"
      ? top + sourceRect.height
      : undefined);

  if (!(
    typeof left === "number" &&
    typeof top === "number" &&
    typeof right === "number" &&
    typeof bottom === "number" &&
    Number.isFinite(left) &&
    Number.isFinite(top) &&
    Number.isFinite(right) &&
    Number.isFinite(bottom)
  )) {
    return null;
  }

  return {
    bottom: Math.max(top, bottom),
    left: Math.min(left, right),
    right: Math.max(left, right),
    top: Math.min(top, bottom),
  };
};

const getMarqueeCanvasBounds = (
  editor: Editor,
  event: MarqueeSelectEventLike,
  fallbackRect: MarqueeClientRect | null = null
) => {
  const rect = getMarqueeClientRect(event, fallbackRect);

  if (!rect) {
    return null;
  }

  const start = getCanvasPoint(editor, rect.left, rect.top);
  const end = getCanvasPoint(editor, rect.right, rect.bottom);

  if (!(start && end)) {
    return null;
  }

  const minX = Math.min(start.x, end.x);
  const minY = Math.min(start.y, end.y);
  const maxX = Math.max(start.x, end.x);
  const maxY = Math.max(start.y, end.y);

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};

export const getNodeToolMarqueeNodeIds = (
  editor: Editor,
  event: MarqueeSelectEventLike,
  fallbackRect: MarqueeClientRect | null = null
) => {
  const marqueeBounds = getMarqueeCanvasBounds(editor, event, fallbackRect);

  if (marqueeBounds) {
    return getUniqueNodeIds(
      editor.getCurveNodeIdsTouchingMarquee(marqueeBounds)
    );
  }

  const selectedNodeIds = getNodeIdsFromSelectedTargets(event.selected);
  const candidateNodeIds = selectedNodeIds.flatMap((nodeId) => {
    const node = editor.getNode(nodeId);

    if (isEditableCurveNode(node)) {
      return [nodeId];
    }

    return editor
      .getDescendantLeafNodeIds(nodeId)
      .filter((descendantNodeId) => {
        const descendantNode = editor.getNode(descendantNodeId);

        return (
          editor.isNodeEffectivelyVisible(descendantNodeId) &&
          isEditableCurveNode(descendantNode)
        );
      });
  });

  return getUniqueNodeIds(candidateNodeIds);
};

export const getPointerToolMarqueeNodeIds = (
  editor: Editor,
  event: MarqueeSelectEventLike,
  fallbackRect: MarqueeClientRect | null = null
) => {
  const marqueeBounds = getMarqueeCanvasBounds(editor, event, fallbackRect);

  if (!marqueeBounds) {
    return getUniqueNodeIds(
      getNodeIdsFromSelectedTargets(event.selected).map((target) =>
        editor.getSelectionTargetNodeId(target)
      )
    );
  }

  return editor.getNodeIdsInMarquee(marqueeBounds);
};

export const getMarqueeCandidatePreview = (
  editor: Editor,
  nodeId: string
): MarqueeCandidatePreviewData | null => {
  const node = editor.getNode(nodeId);

  if (!(node && editor.isNodeEffectivelyVisible(node.id))) {
    return null;
  }

  const pathPreview = getNodePathHostPreview(editor, nodeId);
  if (pathPreview) {
    return { ...pathPreview, kind: "path" };
  }

  const frame =
    editor.getSelectionTransformFrame([node.id], { includePreview: false }) ||
    editor.getNodeFrame(node.id);

  if (!frame) {
    return null;
  }

  const rect = getHostRectFromNodeFrame(editor, frame);

  return rect ? { kind: "bounds", nodeId, rect } : null;
};

export const canStartObjectMarquee = (activeTool: string) =>
  activeTool === "pointer" || activeTool === "node";

export const isSelectedArtboardMoveableTarget = (
  editor: Editor,
  target: EventTarget | null
) => {
  if (!(target instanceof Element && target.closest(".canvas-moveable"))) {
    return false;
  }

  if (editor.selectedNodeIds.length !== 1) {
    return false;
  }

  return editor.getNode(editor.selectedNodeIds[0])?.type === "artboard";
};

export const startsOutsideEditor = (
  event: PointerEvent,
  container: Element
) => {
  const view = container.ownerDocument.defaultView;
  const isPastWindowEdge =
    !!view &&
    (event.clientX < 0 ||
      event.clientY < 0 ||
      event.clientX >= view.innerWidth ||
      event.clientY >= view.innerHeight);

  return !(
    (event.target instanceof Node && container.contains(event.target)) ||
    isPastWindowEdge
  );
};
