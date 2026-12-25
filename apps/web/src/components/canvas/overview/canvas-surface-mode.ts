import type { Editor } from "@punchpress/engine";
import { useCallback, useSyncExternalStore } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { selectArtboardIds } from "../canvas-artboard-selectors";

const OVERVIEW_MAX_ZOOM = 0.42;
const OVERVIEW_MAX_DEVICE_EDGE = 640;
const SURFACE_NODE_THRESHOLD = 64;
export const SURFACE_ARTBOARD_THRESHOLD = 4;

type CanvasSurfaceMode = "dom" | "overview" | "zoom-hybrid";

interface SurfaceModeController {
  getDomMountedArtboardIds(): ReadonlySet<string>;
  getMode(): CanvasSurfaceMode;
  setDomMountedArtboardIds(ids: ReadonlySet<string>): void;
  subscribe(listener: () => void): () => void;
}

const controllersByEditor = new WeakMap<Editor, SurfaceModeController>();

const largestEdgeByNodes = new WeakMap<object, number>();

const getLargestArtboardEdge = (editor: Editor) => {
  const { nodes } = editor.getState();
  let edge = largestEdgeByNodes.get(nodes);
  if (edge === undefined) {
    edge = 0;
    for (const node of nodes) {
      if (node.type === "artboard") {
        edge = Math.max(edge, node.width, node.height);
      }
    }
    largestEdgeByNodes.set(nodes, edge);
  }
  return edge;
};

const computeMode = (editor: Editor): CanvasSurfaceMode => {
  const zoom = editor.viewport.zoom;
  const deviceEdge =
    getLargestArtboardEdge(editor) * zoom * (window.devicePixelRatio || 1);
  if (
    zoom > 0 &&
    zoom < OVERVIEW_MAX_ZOOM &&
    deviceEdge <= OVERVIEW_MAX_DEVICE_EDGE
  ) {
    return "overview";
  }

  if (editor.viewport.continuousZoom) {
    return "zoom-hybrid";
  }

  return "dom";
};

const createSurfaceModeController = (editor: Editor): SurfaceModeController => {
  const listeners = new Set<() => void>();
  let mode: CanvasSurfaceMode = computeMode(editor);
  let domMountedArtboardIds: ReadonlySet<string> = new Set();
  let unsubscribeViewport: (() => void) | null = null;
  let unsubscribeContinuousZoom: (() => void) | null = null;
  let unsubscribeSession: (() => void) | null = null;

  const sync = () => {
    const nextMode = computeMode(editor);
    if (nextMode === mode) {
      return;
    }

    mode = nextMode;
    for (const listener of listeners) {
      listener();
    }
  };

  const start = () => {
    if (unsubscribeViewport) {
      return;
    }

    mode = computeMode(editor);
    unsubscribeViewport = editor.viewport.subscribePresentation(sync);
    unsubscribeContinuousZoom = editor.viewport.subscribeContinuousZoom(sync);
    unsubscribeSession = editor.sessionStore.subscribe(sync);
  };

  const stop = () => {
    unsubscribeViewport?.();
    unsubscribeViewport = null;
    unsubscribeContinuousZoom?.();
    unsubscribeContinuousZoom = null;
    unsubscribeSession?.();
    unsubscribeSession = null;
  };

  return {
    getDomMountedArtboardIds() {
      return domMountedArtboardIds;
    },

    getMode() {
      return computeMode(editor);
    },

    setDomMountedArtboardIds(ids) {
      if (
        ids.size === domMountedArtboardIds.size &&
        [...ids].every((id) => domMountedArtboardIds.has(id))
      )
        return;
      domMountedArtboardIds = ids;
      for (const listener of listeners) listener();
    },

    subscribe(listener) {
      listeners.add(listener);
      start();

      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop();
        }
      };
    },
  };
};

export const getCanvasSurfaceModeController = (
  editor: Editor
): SurfaceModeController => {
  let controller = controllersByEditor.get(editor);
  if (!controller) {
    controller = createSurfaceModeController(editor);
    controllersByEditor.set(editor, controller);
  }
  return controller;
};

const subscribeNoop = () => () => undefined;
const getDomMode = (): CanvasSurfaceMode => "dom";

const canUseOverview = (editor: Editor) => {
  const count = selectArtboardIds(editor).length;
  return (
    count > SURFACE_ARTBOARD_THRESHOLD ||
    (count > 0 &&
      editor.nodes.getRenderTree().placedNodeIds.length >
        SURFACE_NODE_THRESHOLD)
  );
};

export const isCanvasOverview = (editor: Editor) =>
  computeMode(editor) === "overview" && canUseOverview(editor);

export const useDomArtboards = (mode: CanvasSurfaceMode) => {
  const controller = getCanvasSurfaceModeController(useEditor());
  return useSyncExternalStore(
    mode === "overview" ? controller.subscribe : subscribeNoop,
    controller.getDomMountedArtboardIds,
    controller.getDomMountedArtboardIds
  );
};

export const useCanvasSurfaceMode = (): CanvasSurfaceMode => {
  const enabled = useEditorValue(canUseOverview);
  const editor = useEditor();
  const controller = getCanvasSurfaceModeController(editor);
  const subscribe = useCallback(
    (listener: () => void) =>
      enabled ? controller.subscribe(listener) : subscribeNoop(),
    [controller, enabled]
  );
  const getSnapshot = useCallback(
    () => (enabled ? controller.getMode() : getDomMode()),
    [controller, enabled]
  );

  return useSyncExternalStore(subscribe, getSnapshot, getDomMode);
};
