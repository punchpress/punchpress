import type { Editor } from "../editor";
import { flyTo } from "./flight";
import {
  getDocumentViewport,
  getFittedViewport,
  getHostArea,
} from "./viewport-fit";

type Destination = "all" | "selection" | "frame" | "actual" | "in" | "out";

export const createNavigation = (editor: Editor) => {
  const listeners = new Set<(zoom: number) => void>();
  const announce = () => {
    for (const listener of listeners) listener(editor.viewport.zoom);
  };
  const targets = (action: Destination) => {
    if (action === "frame") {
      const frame = editor.nodes.getOwningFrame(editor.nodes.activeLayerId);
      return frame ? [frame.id] : [];
    }
    return action === "all" ? editor.nodes.getChildIds() : editor.selection.ids;
  };
  return {
    subscribeNavigation(listener: (zoom: number) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    stopFlight() {
      if (editor.viewport.continuousZoom?.owner === "flight") {
        editor.viewport.interruptContinuousZoom("end");
      }
    },
    canNavigate(action: Destination) {
      if (action === "in")
        return editor.viewport.zoom < editor.viewport.maxZoom;
      if (action === "out")
        return editor.viewport.zoom > editor.viewport.minZoom;
      return (
        action === "actual" ||
        targets(action).some(
          (id) =>
            editor.nodes.isEffectivelyVisible(id) &&
            editor.nodes.get(id)?.type !== "empty"
        )
      );
    },
    navigate(action: Destination, ids?: readonly string[]) {
      const camera = editor.viewport;
      if (!editor.hostRef || !editor.viewerRef) return;
      camera.cancelPendingFocus();
      camera.interruptContinuousZoom("discrete-zoom");
      if (action === "in" || action === "out" || action === "actual") {
        if (action === "in") camera.zoomIn();
        else if (action === "out") camera.zoomOut();
        else camera.zoomTo(1);
        announce();
        return;
      }
      const area = editor.getViewportFitArea?.() ?? getHostArea(editor.hostRef);
      if (action === "all") {
        const target = getDocumentViewport(editor, area);
        if (target) flyTo(editor, target, area, announce);
        return;
      }
      const visible = (ids ?? targets(action)).filter((id) =>
        editor.nodes.isEffectivelyVisible(id)
      );
      if (!visible.length) return;
      const bounds = editor.selection.getBounds(visible);
      if (bounds)
        flyTo(
          editor,
          getFittedViewport(bounds, area, {
            maxZoom: action === "selection" ? 8 : 1,
          }),
          area,
          announce
        );
    },
  };
};
