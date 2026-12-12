import type { Editor } from "../../editor";
import type { PixelSelectionManager } from "../../raster/pixel-selection/pixel-selection-manager";
import { isPixelSelectionTool } from "../selection/selection-gesture";

interface PixelSelectionShortcut {
  applies: (selection: PixelSelectionManager) => boolean;
  key: string;
  run: (selection: PixelSelectionManager) => void;
  shiftKey: boolean;
}

const PIXEL_SELECTION_SHORTCUTS: PixelSelectionShortcut[] = [
  {
    applies: (selection) => Boolean(selection.getPlane()),
    key: "a",
    run: (selection) => selection.selectAll(),
    shiftKey: false,
  },
  {
    applies: (selection) => Boolean(selection.current),
    key: "d",
    run: (selection) => selection.deselect(),
    shiftKey: false,
  },
  {
    applies: (selection) => Boolean(selection.previous),
    key: "d",
    run: (selection) => selection.reselect(),
    shiftKey: true,
  },
  {
    applies: (selection) => selection.isActive,
    key: "i",
    run: (selection) => selection.invert(),
    shiftKey: true,
  },
];

export const handlePixelSelectionShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return false;
  }

  const shortcut = PIXEL_SELECTION_SHORTCUTS.find(
    (candidate) =>
      candidate.key === key && candidate.shiftKey === Boolean(event.shiftKey)
  );

  if (!(
    shortcut &&
    (isPixelSelectionTool(editor.activeTool) ||
      shortcut.applies(editor.pixelSelection))
  )) {
    return false;
  }

  event.preventDefault();
  shortcut.run(editor.pixelSelection);
  return true;
};

export const handleColorRangeKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  const { colorRange } = editor.pixelSelection;

  if (!colorRange.state || event.code === "Space") {
    return false;
  }

  event.preventDefault();
  if (key === "enter") {
    colorRange.commit();
  } else if (key === "escape") {
    colorRange.close();
  }
  return true;
};

const NUDGES: Record<string, { x: number; y: number }> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

const TRANSFORM_PASS_THROUGH_CODES = new Set([
  "AltLeft",
  "AltRight",
  "ControlLeft",
  "ControlRight",
  "MetaLeft",
  "MetaRight",
  "ShiftLeft",
  "ShiftRight",
  "Space",
]);

export const handleSelectionTransformKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  const { transform } = editor.pixelSelection;
  const isUndo =
    (event.metaKey || event.ctrlKey) && (key === "z" || key === "y");

  if (
    !transform.session ||
    isUndo ||
    TRANSFORM_PASS_THROUGH_CODES.has(event.code)
  ) {
    return false;
  }

  event.preventDefault();
  const nudge = NUDGES[event.code];
  const distance = event.shiftKey ? 10 : 1;

  if (key === "enter") {
    transform.commit();
  } else if (key === "escape") {
    transform.cancel();
  } else if (nudge) {
    transform.nudge(nudge.x * distance, nudge.y * distance);
  }
  return true;
};

export const handlePixelSelectionModalKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) =>
  handleColorRangeKeyDown(editor, event, key) ||
  handleSelectionTransformKeyDown(editor, event, key);

export const handleQuickMaskKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (key !== "q" || event.shiftKey) {
    return false;
  }

  event.preventDefault();
  editor.pixelSelection.toggleQuickMask();
  return true;
};
