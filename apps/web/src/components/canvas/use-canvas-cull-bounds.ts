import type { Bounds, Editor } from "@punchpress/engine";
import { useCallback, useSyncExternalStore } from "react";
import { useEditor } from "../../editor-react/use-editor";

const PAD_RATIO = 0.35;
const ZOOM_OUT_PAD_RATIO = 0.2;
const MIN_PAD_WORLD = 200;
const SAFE_MARGIN_RATIO = 0.08;
const MIN_SAFE_MARGIN_WORLD = 48;
const MIN_ZOOM_RATIO = 0.5;
const MAX_ZOOM_RATIO = 2;

interface CullSnapshot {
  bounds: Bounds | null;
  zoom: number;
}

interface CullController {
  getSnapshot(): Bounds | null;
  subscribe(listener: () => void): () => void;
}

const controllersByEditor = new WeakMap<Editor, CullController>();

const computeLiveWorldBounds = (
  editor: Editor,
  hostSize: { height: number; width: number }
): { bounds: Bounds; zoom: number } | null => {
  const viewer = editor.viewerRef;
  const zoom = editor.viewport.zoom;

  if (!(viewer && zoom > 0 && hostSize.width > 0 && hostSize.height > 0)) {
    return null;
  }

  const minX = viewer.getScrollLeft();
  const minY = viewer.getScrollTop();
  const width = hostSize.width / zoom;
  const height = hostSize.height / zoom;

  if (!(
    Number.isFinite(minX) &&
    Number.isFinite(minY) &&
    Number.isFinite(width) &&
    Number.isFinite(height)
  )) {
    return null;
  }

  return {
    bounds: {
      height,
      maxX: minX + width,
      maxY: minY + height,
      minX,
      minY,
      width,
    },
    zoom,
  };
};

const isWithinHysteresis = (
  current: CullSnapshot,
  live: { bounds: Bounds; zoom: number },
  isContinuousZoom: boolean
): boolean => {
  const outer = current.bounds;
  if (!outer || current.zoom <= 0) {
    return false;
  }

  const safeX = Math.max(
    live.bounds.width * SAFE_MARGIN_RATIO,
    MIN_SAFE_MARGIN_WORLD
  );
  const safeY = Math.max(
    live.bounds.height * SAFE_MARGIN_RATIO,
    MIN_SAFE_MARGIN_WORLD
  );
  const containsLive =
    outer.minX <= live.bounds.minX - safeX &&
    outer.maxX >= live.bounds.maxX + safeX &&
    outer.minY <= live.bounds.minY - safeY &&
    outer.maxY >= live.bounds.maxY + safeY;

  if (!containsLive) {
    return false;
  }

  if (isContinuousZoom) {
    return true;
  }

  const zoomRatio = live.zoom / current.zoom;
  return zoomRatio >= MIN_ZOOM_RATIO && zoomRatio <= MAX_ZOOM_RATIO;
};

const expandCullBounds = (live: Bounds, padRatio: number): Bounds => {
  const padX = Math.max(live.width * padRatio, MIN_PAD_WORLD);
  const padY = Math.max(live.height * padRatio, MIN_PAD_WORLD);
  const minX = live.minX - padX;
  const minY = live.minY - padY;
  const maxX = live.maxX + padX;
  const maxY = live.maxY + padY;

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};

const createCullController = (editor: Editor): CullController => {
  const listeners = new Set<() => void>();
  let snapshot: CullSnapshot = { bounds: null, zoom: 0 };
  let hostSize = { height: 0, width: 0 };
  let observedHost: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let unsubscribeViewport: (() => void) | null = null;
  let unsubscribeContinuousZoom: (() => void) | null = null;

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const readHostSize = (host: HTMLElement) => {
    const width = host.clientWidth || host.getBoundingClientRect().width;
    const height = host.clientHeight || host.getBoundingClientRect().height;
    hostSize = { height, width };
  };

  const syncObservedHost = () => {
    const nextHost = editor.hostRef;
    if (nextHost === observedHost) {
      if (nextHost && (hostSize.width <= 0 || hostSize.height <= 0)) {
        readHostSize(nextHost);
      }
      return;
    }

    resizeObserver?.disconnect();
    resizeObserver = null;
    observedHost = nextHost;

    if (!nextHost) {
      hostSize = { height: 0, width: 0 };
      return;
    }

    readHostSize(nextHost);
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        const { height, width } = entry.contentRect;
        if (width !== hostSize.width || height !== hostSize.height) {
          hostSize = { height, width };
          update(true);
        }
      });
      resizeObserver.observe(nextHost);
    }
  };

  const update = (shouldNotify: boolean) => {
    syncObservedHost();
    const live = computeLiveWorldBounds(editor, hostSize);

    if (!live) {
      if (snapshot.bounds !== null) {
        snapshot = { bounds: null, zoom: 0 };
        if (shouldNotify) {
          notify();
        }
      }
      return;
    }

    const isContinuousZoom = Boolean(editor.viewport.continuousZoom);
    if (isContinuousZoom && snapshot.bounds !== null) {
      return;
    }

    if (isWithinHysteresis(snapshot, live, isContinuousZoom)) {
      return;
    }

    const padRatio =
      isContinuousZoom && snapshot.zoom > 0 && live.zoom < snapshot.zoom
        ? ZOOM_OUT_PAD_RATIO
        : PAD_RATIO;

    snapshot = {
      bounds: expandCullBounds(live.bounds, padRatio),
      zoom: live.zoom,
    };

    if (shouldNotify) {
      notify();
    }
  };

  const start = () => {
    if (unsubscribeViewport) {
      return;
    }
    update(false);
    unsubscribeViewport = editor.viewport.subscribePresentation(() => {
      update(true);
    });
    unsubscribeContinuousZoom = editor.viewport.subscribeContinuousZoom(() => {
      if (!editor.viewport.continuousZoom) {
        update(true);
      }
    });
  };

  const stop = () => {
    unsubscribeViewport?.();
    unsubscribeViewport = null;
    unsubscribeContinuousZoom?.();
    unsubscribeContinuousZoom = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    observedHost = null;
  };

  return {
    getSnapshot() {
      if (!unsubscribeViewport) {
        update(false);
      }
      return snapshot.bounds;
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

const getCullController = (editor: Editor): CullController => {
  let controller = controllersByEditor.get(editor);
  if (!controller) {
    controller = createCullController(editor);
    controllersByEditor.set(editor, controller);
  }
  return controller;
};

const subscribeNoop = () => () => undefined;
const getNullSnapshot = () => null;

export const useCanvasCullBounds = (enabled: boolean): Bounds | null => {
  const editor = useEditor();
  const controller = getCullController(editor);
  const subscribe = useCallback(
    (listener: () => void) =>
      enabled ? controller.subscribe(listener) : subscribeNoop(),
    [controller, enabled]
  );
  const getSnapshot = useCallback(
    () => (enabled ? controller.getSnapshot() : getNullSnapshot()),
    [controller, enabled]
  );

  return useSyncExternalStore(subscribe, getSnapshot, getNullSnapshot);
};
