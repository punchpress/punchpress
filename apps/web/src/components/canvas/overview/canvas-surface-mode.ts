import type { Editor } from "@punchpress/engine";
import { useCallback, useSyncExternalStore } from "react";
import { useEditor } from "../../../editor-react/use-editor";

export const OVERVIEW_SURFACE_ZOOM = 0.42;
export const SURFACE_NODE_THRESHOLD = 64;
export const SURFACE_ARTBOARD_THRESHOLD = 4;

export type CanvasSurfaceMode = "dom" | "overview" | "zoom-hybrid";

interface SurfaceModeController {
  getDomMountedArtboardIds(): ReadonlySet<string>;
  getMode(): CanvasSurfaceMode;
  setDomMountedArtboardIds(ids: ReadonlySet<string>): void;
  subscribe(listener: () => void): () => void;
}

const controllersByEditor = new WeakMap<Editor, SurfaceModeController>();

const computeMode = (editor: Editor): CanvasSurfaceMode => {
  const zoom = editor.viewport.zoom;
  if (zoom > 0 && zoom < OVERVIEW_SURFACE_ZOOM) {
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
  };

  const stop = () => {
    unsubscribeViewport?.();
    unsubscribeViewport = null;
    unsubscribeContinuousZoom?.();
    unsubscribeContinuousZoom = null;
  };

  return {
    getDomMountedArtboardIds() {
      return domMountedArtboardIds;
    },

    getMode() {
      if (!unsubscribeViewport) {
        mode = computeMode(editor);
      }
      return mode;
    },

    setDomMountedArtboardIds(ids) {
      domMountedArtboardIds = ids;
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

export const useCanvasSurfaceMode = (enabled: boolean): CanvasSurfaceMode => {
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
