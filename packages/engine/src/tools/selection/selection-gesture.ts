import type { Editor } from "../../editor";
import type { RasterPoint } from "../../raster/contracts";
import {
  getMaskCoverage,
  type SelectionMode,
} from "../../raster/pixel-selection/mask";
import {
  type SelectionPlane,
  worldToPlanePoint,
} from "../../raster/pixel-selection/plane";
import type { StateNode } from "../state-node";

export const PIXEL_SELECTION_TOOL_IDS = new Set([
  "marquee",
  "lasso",
  "magicWand",
  "quickSelection",
]);

export const isPixelSelectionTool = (toolId: string) =>
  PIXEL_SELECTION_TOOL_IDS.has(toolId);

export const SELECTION_DRAG_THRESHOLD_PX = 3;

export type SelectionPointerDown = {
  event?: { altKey?: boolean; shiftKey?: boolean };
  point: RasterPoint;
};

export type SelectionPointerUpdate = {
  altKey?: boolean;
  dragDistancePx?: number;
  point: RasterPoint;
  preserveAspectRatio?: boolean;
  spaceKey?: boolean;
};

export type SelectionGesture = {
  altAtStart: boolean;
  mode: SelectionMode;
  plane: SelectionPlane;
  shiftAtStart: boolean;
  start: RasterPoint;
  startsInsideSelection: boolean;
};

export type SelectionGestureOwner = StateNode & { gesture: SelectionGesture };

export const beginSelectionGesture = (
  editor: Editor,
  { event, point }: SelectionPointerDown
): SelectionGesture | null => {
  const plane = editor.pixelSelection.getGesturePlane(point);
  const start = plane ? worldToPlanePoint(editor, plane, point) : null;

  if (!(plane && start)) {
    return null;
  }

  const shiftAtStart = Boolean(event?.shiftKey);
  const altAtStart = Boolean(event?.altKey);
  const mode = getModifierMode(
    shiftAtStart,
    altAtStart,
    editor.selectionToolSettings.mode
  );
  const mask = editor.pixelSelection.getMask();

  return {
    altAtStart,
    mode,
    plane,
    shiftAtStart,
    start,
    startsInsideSelection:
      mode === "replace" &&
      editor.pixelSelection.current?.planeId === plane.id &&
      getMaskCoverage(mask, start.x, start.y) >= 128,
  };
};

export const toGesturePlanePoint = (
  editor: Editor,
  gesture: SelectionGesture,
  point: RasterPoint
) => worldToPlanePoint(editor, gesture.plane, point) ?? gesture.start;

export const isSelectionDrag = (info: SelectionPointerUpdate) =>
  (info.dragDistancePx ?? 0) >= SELECTION_DRAG_THRESHOLD_PX;

export const createSelectionSession = (root: StateNode) => ({
  cancel: () => root.handleEvent("onCancel"),
  cancelOnEscape: true,
  complete: (info: SelectionPointerUpdate) =>
    root.handleEvent("onPointerUp", info),
  update: (info: SelectionPointerUpdate) =>
    root.handleEvent("onPointerMove", info),
});

const NUDGE_DIRECTIONS = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

export const getSelectionNudgeShortcuts = (editor: Editor) => {
  if (!editor.pixelSelection.isActive) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(NUDGE_DIRECTIONS).map(([code, direction]) => [
      code,
      (event?: { shiftKey?: boolean }) => {
        const distance = event?.shiftKey ? 10 : 1;

        editor.pixelSelection.translate(
          direction.x * distance,
          direction.y * distance
        );
      },
    ])
  );
};

export const getModifierMode = (
  shift: boolean,
  alt: boolean,
  fallback: SelectionMode
): SelectionMode => {
  if (shift && alt) {
    return "intersect";
  }

  if (shift) {
    return "add";
  }

  return alt ? "subtract" : fallback;
};
