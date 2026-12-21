import type { NodeDocument } from "@punchpress/punch-schema";
import { MAX_ZOOM, MIN_ZOOM } from "../constants";
import type { Editor } from "../editor";
import { clamp } from "../math";
import {
  type BoundsEdges,
  isArtboardNode,
  isContentContainerNode,
  isVectorNode,
} from "../nodes";
import {
  getFittedViewport,
  getHostArea,
  type FocusViewportOptions,
} from "./viewport-fit";
import { applyViewport } from "./viewport-move";

const stops = [
  MIN_ZOOM,
  0.02,
  0.04,
  0.0625,
  0.125,
  0.25,
  0.5,
  1,
  2,
  4,
  8,
  16,
  32,
  64,
  MAX_ZOOM,
];

const descendingStops = [...stops].reverse();

export const zoomIn = (editor: Editor) => {
  const viewer = editor.viewerRef;
  if (!viewer) {
    return;
  }

  applyDiscreteZoom(
    editor,
    stops.find((stop) => stop > editor.viewport.zoom + 1e-9) ?? MAX_ZOOM
  );
};

export const zoomOut = (editor: Editor) => {
  const viewer = editor.viewerRef;
  if (!viewer) {
    return;
  }

  applyDiscreteZoom(
    editor,
    descendingStops.find((stop) => stop < editor.viewport.zoom - 1e-9) ??
      MIN_ZOOM
  );
};

export const zoomTo = (editor: Editor, zoom: number) => {
  if (!(editor.viewerRef && Number.isFinite(zoom))) {
    return false;
  }

  applyDiscreteZoom(editor, clamp(zoom, MIN_ZOOM, MAX_ZOOM));
  return true;
};

const applyDiscreteZoom = (editor: Editor, zoom: number) => {
  const size = editor.getViewportFitArea?.() ?? getViewportSize(editor);
  const { x, y, zoom: currentZoom } = editor.viewport.getState();

  if (!size) {
    applyViewport(editor, { zoom });
    return;
  }

  const centerX = size.x + size.width / 2;
  const centerY = size.y + size.height / 2;
  applyViewport(editor, {
    x: x + centerX / currentZoom - centerX / zoom,
    y: y + centerY / currentZoom - centerY / zoom,
    zoom,
  });
};

const getViewportSize = (editor: Editor) => {
  const viewer = editor.viewerRef;
  const width = viewer?.getContainerWidth?.();
  const height = viewer?.getContainerHeight?.();

  if (
    typeof width === "number" &&
    width > 0 &&
    typeof height === "number" &&
    height > 0
  ) {
    return { height, width, x: 0, y: 0 };
  }

  const rect = editor.hostRef?.getBoundingClientRect?.();

  return rect && rect.width > 0 && rect.height > 0
    ? { height: rect.height, width: rect.width, x: 0, y: 0 }
    : null;
};

export const cancelPendingViewportFocus = (editor: Editor) => {
  editor.pendingDocumentFit = false;
  editor.viewportFocusRequest += 1;

  if (
    typeof window === "undefined" ||
    editor.pendingViewportFocusFrame === null
  ) {
    editor.pendingViewportFocusFrame = null;
    return;
  }

  window.cancelAnimationFrame(editor.pendingViewportFocusFrame);
  editor.pendingViewportFocusFrame = null;
};

export const scheduleViewportFocus = (
  editor: Editor,
  nodeIds: readonly string[],
  options: FocusViewportOptions = {}
) => {
  if (typeof window === "undefined") {
    return;
  }

  cancelPendingViewportFocus(editor);
  editor.viewportFocusRequest += 1;

  const requestId = editor.viewportFocusRequest;
  const attemptFocus = (attempt = 0) => {
    if (editor.viewportFocusRequest !== requestId) {
      return;
    }

    const visibleNodeIds = nodeIds.filter((nodeId) => {
      return editor.nodes.isEffectivelyVisible(nodeId);
    });

    if (visibleNodeIds.length === 0) {
      editor.pendingViewportFocusFrame = null;
      return;
    }

    const bounds = editor.selection.getBounds(visibleNodeIds);
    const hasViewport = Boolean(editor.viewerRef && editor.hostRef);
    const hasMeasurableBounds = Boolean(
      bounds && (bounds.maxX - bounds.minX > 1 || bounds.maxY - bounds.minY > 1)
    );
    const isReady =
      hasMeasurableBounds &&
      visibleNodeIds.every((nodeId) => isNodeReadyForFocus(editor, nodeId));

    if (bounds && hasViewport && (isReady || attempt >= 120)) {
      editor.pendingViewportFocusFrame = null;
      focusCanvasBoundsInViewport(editor, bounds, options);
      return;
    }

    if (!hasMeasurableBounds) {
      editor.selectionBoundsCache = null;
    }

    editor.pendingViewportFocusFrame = window.requestAnimationFrame(() => {
      attemptFocus(attempt + 1);
    });
  };

  editor.pendingViewportFocusFrame = window.requestAnimationFrame(() => {
    attemptFocus();
  });
};

const isNodeReadyForFocus = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (isArtboardNode(node)) {
    return Boolean(editor.nodes.getGeometry(nodeId)?.ready);
  }

  if (isContentContainerNode(node)) {
    return true;
  }

  return Boolean(
    editor.nodes.getGeometry(nodeId)?.ready && hasRenderedElement(editor, node)
  );
};

const hasRenderedElement = (
  editor: Editor,
  node: NodeDocument | null | undefined
) => {
  let currentNode = node;

  while (currentNode) {
    if (
      editor.nodes.getTransformElement(currentNode.id) ||
      editor.nodes.getElement(currentNode.id)
    ) {
      return true;
    }

    currentNode = isVectorNode(editor.nodes.get(currentNode.parentId))
      ? editor.nodes.get(currentNode.parentId)
      : null;
  }

  return false;
};

export const focusCanvasBoundsInViewport = (
  editor: Editor,
  bounds: BoundsEdges | null | undefined,
  options: FocusViewportOptions = {}
) => {
  if (!(editor.viewerRef && editor.hostRef && bounds)) {
    return;
  }

  applyViewport(
    editor,
    getFittedViewport(
      bounds,
      editor.getViewportFitArea?.() ?? getHostArea(editor.hostRef),
      options
    )
  );
};
