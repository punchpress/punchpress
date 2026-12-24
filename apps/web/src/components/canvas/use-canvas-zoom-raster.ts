import type { ContinuousZoomEndReason, Editor } from "@punchpress/engine";
import { useCallback } from "react";
import { useCanvasSession } from "@/editor-react/use-canvas-session";
import { incrementPerfCounter, PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../editor-react/use-editor";
import { getPresentationElement } from "./placement/presentation-elements";
import { getPlacementElements } from "./placement/shell-state";

interface HintedRoot {
  element: HTMLElement;
  previousWillChange: string;
}

export const useCanvasZoomRaster = (hostElement: HTMLElement | null) => {
  const editor = useEditor();

  useCanvasSession(
    useCallback(() => {
      let hinted: HintedRoot[] = [];
      const hintedElements = new Set<HTMLElement>();
      let active = false;

      // WARNING: will-change makes Chromium scale the old pixels during a zoom. Removing it on release triggers the sharp redraw, so always pair them (2026-10).
      const promoteMountedRoots = () => {
        let added = 0;

        for (const element of getArtRoots(editor)) {
          if (hintedElements.has(element)) {
            continue;
          }

          const previousWillChange = element.style.willChange;
          element.style.willChange = "transform";
          hinted.push({ element, previousWillChange });
          hintedElements.add(element);
          added += 1;
        }

        if (added > 0) {
          incrementPerfCounter(PERF_COUNTERS.renderZoomReuseRoots, added);
        }
      };

      const release = () => {
        if (!active) {
          return;
        }

        active = false;

        for (const { element, previousWillChange } of hinted) {
          element.style.willChange = previousWillChange;
        }

        hinted = [];
        hintedElements.clear();
        if (hostElement) {
          delete hostElement.dataset.zoomRasterMode;
        }
        editor.nodes.notifyPlacementSurfaceApplied();
      };

      const sync = () => {
        if (!editor.viewport.continuousZoom) {
          release();
          return;
        }

        if (active) {
          return;
        }

        active = true;
        promoteMountedRoots();

        if (hostElement) {
          hostElement.dataset.zoomRasterMode = "reuse";
        }
      };

      const interrupt = (reason: ContinuousZoomEndReason) => () => {
        editor.viewport.interruptContinuousZoom(reason);
      };
      const interruptOnBlur = interrupt("blur");
      const interruptOnPointerDown = interrupt("pointer-down");
      const interruptWhenHidden = () => {
        if (document.visibilityState === "hidden") {
          editor.viewport.interruptContinuousZoom("hidden");
        }
      };
      const unsubscribe = editor.viewport.subscribeContinuousZoom(sync);
      const unsubscribePlacement = editor.nodes.subscribePlacementSurface(
        () => {
          if (active) {
            promoteMountedRoots();
          }
        }
      );

      sync();
      window.addEventListener("blur", interruptOnBlur);
      window.addEventListener("pointerdown", interruptOnPointerDown, true);
      document.addEventListener("visibilitychange", interruptWhenHidden);

      return () => {
        unsubscribe();
        unsubscribePlacement();
        window.removeEventListener("blur", interruptOnBlur);
        window.removeEventListener("pointerdown", interruptOnPointerDown, true);
        document.removeEventListener("visibilitychange", interruptWhenHidden);
        editor.viewport.interruptContinuousZoom("unmount");
        release();
      };
    }, [editor, hostElement])
  );
};

const getArtRoots = (editor: Editor): HTMLElement[] => {
  return editor.nodes.getRenderTree().items.flatMap((item) => {
    if (item.kind === "composite") {
      return [];
    }

    const element =
      item.kind === "layer"
        ? getPresentationElement(editor, item.nodeId)
        : getPlacementElements(editor, item.nodeId)?.shellElement;

    return element ? [element] : [];
  });
};
