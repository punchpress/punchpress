import type { VectorSegmentChrome } from "./paper-session-render";
import type { VectorPaperSceneStyles } from "./paper-session-styles";
import type { VectorCursorCompanion, VectorEndpointDragTarget } from "./types";

export const getVectorEndpointDragCursorCompanion = (
  target: VectorEndpointDragTarget | null
): VectorCursorCompanion | null => {
  if (!target) {
    return null;
  }

  return {
    kind: "label",
    offsetX: 28,
    offsetY: -28,
    text: target.behavior === "close-contour" ? "Close Path" : "Snap to Point",
  };
};

export const applyVectorEndpointDragTargetChrome = (
  chrome: VectorSegmentChrome,
  styles: VectorPaperSceneStyles
) => {
  const haloFillColor = styles.hoverHalo.clone();

  haloFillColor.alpha = 0.32;
  chrome.anchorHalo.fillColor = haloFillColor;
  chrome.anchorHalo.visible = true;
  chrome.anchor.strokeColor = styles.selected.clone();
  chrome.anchor.fillColor = styles.surface.clone();
  chrome.anchor.strokeWidth = 2.5;
  chrome.anchorHalo.bringToFront();
  chrome.anchor.bringToFront();
};
