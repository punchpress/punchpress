import type paper from "paper";
import { getVectorBezierHandleAppearance } from "./handle-appearance";
import {
  getVectorHoverHaloFillAlpha,
  getVectorHoverHaloStrokeWidthPx,
} from "./hover-halo";
import type { VectorPaperSceneStyles } from "./paper-session-styles";
import { getPenPreviewHandleAppearance } from "./pen-preview";

const ANCHOR_RADIUS_PX = 6;
const SELECTED_ANCHOR_SCALE = 1.2;

export interface VectorSegmentChrome {
  anchor: paper.Path.Circle;
  anchorHalo: paper.Path.Circle;
  handleIn: paper.Path.Circle;
  handleInHalo: paper.Path.Circle;
  handleInLine: paper.Path;
  handleOut: paper.Path.Circle;
  handleOutHalo: paper.Path.Circle;
  handleOutLine: paper.Path;
}

export const createAnchorItem = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  point: paper.Point
): paper.Path.Circle => {
  const anchor = new scope.Path.Circle({
    center: point,
    fillColor: styles.surface.clone(),
    radius: ANCHOR_RADIUS_PX,
    strokeColor: styles.selected.clone(),
    strokeWidth: styles.anchorWidthPx,
  });

  anchor.shadowBlur = 4;
  anchor.shadowColor = styles.shadow;
  anchor.shadowOffset = new scope.Point(0, 1);

  return anchor;
};

const applyHandleItemAppearance = (
  handle: paper.Path.Circle,
  styles: VectorPaperSceneStyles
) => {
  const fillColor = styles.selected.clone();
  fillColor.alpha = 1;
  handle.fillColor = fillColor;
  handle.strokeColor = null;
  handle.strokeWidth = 0;
};

export const createHandleItem = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  point: paper.Point
): paper.Path.Circle => {
  const bezierHandleAppearance = getVectorBezierHandleAppearance();

  return new scope.Path.Circle({
    center: point,
    fillColor: styles.selected.clone(),
    radius: bezierHandleAppearance.radiusPx,
    strokeColor: null,
    strokeWidth: 0,
  });
};

export const createPreviewAnchorItem = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  point: paper.Point
): paper.Path.Circle => {
  const fillColor = styles.surface.clone();
  fillColor.alpha = 0.65;
  const strokeColor = styles.selected.clone();
  strokeColor.alpha = 0.7;

  return new scope.Path.Circle({
    center: point,
    fillColor,
    radius: ANCHOR_RADIUS_PX,
    strokeColor,
    strokeWidth: styles.anchorWidthPx,
    visible: false,
  });
};

export const createPreviewHandleItem = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  point: paper.Point
): paper.Path.Circle => {
  const previewHandleAppearance = getPenPreviewHandleAppearance();
  const fillColor = styles.selected.clone();
  fillColor.alpha = previewHandleAppearance.fillMode === "solid" ? 1 : 0.65;

  return new scope.Path.Circle({
    center: point,
    fillColor,
    radius: previewHandleAppearance.radiusPx,
    strokeColor: null,
    visible: false,
  });
};

export const createHandleLine = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  from: paper.Point,
  to: paper.Point
): paper.Path => {
  const strokeColor = styles.selected.clone();
  strokeColor.alpha = 0.6;

  return new scope.Path({
    segments: [from, to],
    strokeCap: "round",
    strokeColor,
    strokeWidth: styles.handleLineWidthPx,
  });
};

export const createPreviewHandleLine = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  point: paper.Point
): paper.Path => {
  const line = createHandleLine(scope, styles, point, point);
  const strokeColor = styles.selected.clone();
  strokeColor.alpha = 0.5;
  line.visible = false;
  line.strokeColor = strokeColor;
  return line;
};

export const createHoverHaloItem = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  point: paper.Point,
  radius: number
): paper.Path.Circle => {
  const fillColor = styles.hoverHalo.clone();
  fillColor.alpha = getVectorHoverHaloFillAlpha();

  return new scope.Path.Circle({
    center: point,
    fillColor,
    radius,
    strokeColor: null,
    strokeWidth: getVectorHoverHaloStrokeWidthPx(),
    visible: false,
  });
};

const setItemScale = (item: paper.Item, nextScale: number) => {
  const currentScale =
    typeof item.data?.currentScale === "number" ? item.data.currentScale : 1;

  if (currentScale === nextScale) {
    return;
  }

  item.scale(nextScale / currentScale);
  item.data = {
    ...item.data,
    currentScale: nextScale,
  };
};

export const refreshSegmentChrome = (
  segment: paper.Segment,
  chrome: VectorSegmentChrome,
  styles: VectorPaperSceneStyles,
  isSelected: boolean,
  showBezierHandles = false
) => {
  chrome.anchor.position = segment.point;
  chrome.anchorHalo.position = segment.point;
  setItemScale(chrome.anchor, isSelected ? SELECTED_ANCHOR_SCALE : 1);
  chrome.anchor.fillColor = isSelected
    ? styles.selected.clone()
    : styles.surface.clone();
  chrome.anchor.strokeColor = isSelected
    ? styles.surface.clone()
    : styles.selected.clone();
  chrome.anchor.strokeWidth = isSelected
    ? styles.anchorSelectedWidthPx
    : styles.anchorWidthPx;
  chrome.anchorHalo.visible = false;

  const handleInPoint = segment.point.add(segment.handleIn);
  const handleOutPoint = segment.point.add(segment.handleOut);
  const hasHandleIn = showBezierHandles && segment.handleIn.length > 0.01;
  const hasHandleOut = showBezierHandles && segment.handleOut.length > 0.01;

  const handleInStart = chrome.handleInLine.segments[0];
  const handleInEnd = chrome.handleInLine.segments[1];
  if (handleInStart && handleInEnd) {
    handleInStart.point = segment.point;
    handleInEnd.point = handleInPoint;
  }
  chrome.handleInLine.visible = hasHandleIn;
  chrome.handleInHalo.position = handleInPoint;
  chrome.handleInHalo.visible = false;
  chrome.handleIn.position = handleInPoint;
  applyHandleItemAppearance(chrome.handleIn, styles);
  chrome.handleIn.visible = hasHandleIn;

  const handleOutStart = chrome.handleOutLine.segments[0];
  const handleOutEnd = chrome.handleOutLine.segments[1];
  if (handleOutStart && handleOutEnd) {
    handleOutStart.point = segment.point;
    handleOutEnd.point = handleOutPoint;
  }
  chrome.handleOutLine.visible = hasHandleOut;
  chrome.handleOutHalo.position = handleOutPoint;
  chrome.handleOutHalo.visible = false;
  chrome.handleOut.position = handleOutPoint;
  applyHandleItemAppearance(chrome.handleOut, styles);
  chrome.handleOut.visible = hasHandleOut;

  if (isSelected) {
    if (hasHandleIn) {
      chrome.handleInLine.bringToFront();
      chrome.handleIn.bringToFront();
      chrome.handleInHalo.bringToFront();
    }

    if (hasHandleOut) {
      chrome.handleOutLine.bringToFront();
      chrome.handleOut.bringToFront();
      chrome.handleOutHalo.bringToFront();
    }

    chrome.anchorHalo.bringToFront();
    chrome.anchor.bringToFront();
  }
};
