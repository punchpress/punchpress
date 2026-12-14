import type { ContinuousZoomEndReason, Editor } from "@punchpress/engine";
import { useLayoutEffect } from "react";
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

  useLayoutEffect(() => {
    let hinted: HintedRoot[] = [];
    let active = false;

    const release = () => {
      if (!active) {
        return;
      }

      active = false;

      for (const { element, previousWillChange } of hinted) {
        element.style.willChange = previousWillChange;
      }

      hinted = [];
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
      hinted = getArtRoots(editor).map((element) => {
        const previousWillChange = element.style.willChange;

        element.style.willChange = "transform";

        return { element, previousWillChange };
      });

      if (hostElement) {
        hostElement.dataset.zoomRasterMode = "reuse";
      }

      incrementPerfCounter(PERF_COUNTERS.renderZoomReuseRoots, hinted.length);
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

    sync();
    window.addEventListener("blur", interruptOnBlur);
    window.addEventListener("pointerdown", interruptOnPointerDown, true);
    document.addEventListener("visibilitychange", interruptWhenHidden);

    return () => {
      unsubscribe();
      window.removeEventListener("blur", interruptOnBlur);
      window.removeEventListener("pointerdown", interruptOnPointerDown, true);
      document.removeEventListener("visibilitychange", interruptWhenHidden);
      editor.viewport.interruptContinuousZoom("unmount");
      release();
    };
  }, [editor, hostElement]);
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
