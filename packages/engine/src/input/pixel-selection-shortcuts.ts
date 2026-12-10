import { isPixelSelectionTool } from "../tools/selection/selection-gesture";

/**
 * Select menu shortcuts. They own their keys while a selection tool is
 * active or the command has something to act on. ⌘A is Photoshop's Select >
 * All from any tool whenever the active layer sits on a plane; elsewhere it
 * keeps its default.
 */
const PIXEL_SELECTION_SHORTCUTS = [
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

export const handlePixelSelectionShortcutKeyDown = (editor, event, key) => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return false;
  }

  const shortcut = PIXEL_SELECTION_SHORTCUTS.find(
    (candidate) =>
      candidate.key === key && candidate.shiftKey === Boolean(event.shiftKey)
  );

  if (
    !(
      shortcut &&
      (isPixelSelectionTool(editor.activeTool) ||
        shortcut.applies(editor.pixelSelection))
    )
  ) {
    return false;
  }

  event.preventDefault();
  shortcut.run(editor.pixelSelection);
  return true;
};

/**
 * Color Range is modal in Photoshop: while it is open Enter is OK, Esc is
 * Cancel, Space still pans, and every other shortcut is swallowed.
 */
export const handleColorRangeKeyDown = (editor, event, key) => {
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

const NUDGES = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
} as const;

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

/**
 * An open Transform Selection owns the keyboard, as in Photoshop: Enter
 * commits, Esc cancels, arrows nudge the box (Shift: 10 px). Space pans
 * and Undo still drops the transform; other shortcuts wait for the commit.
 */
export const handleSelectionTransformKeyDown = (editor, event, key) => {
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

/** Keys owned by an open Color Range dialog or Transform Selection. */
export const handlePixelSelectionModalKeyDown = (editor, event, key) =>
  handleColorRangeKeyDown(editor, event, key) ||
  handleSelectionTransformKeyDown(editor, event, key);

/** Q toggles Quick Mask, as in Photoshop, whatever tool is active. */
export const handleQuickMaskKeyDown = (editor, event, key) => {
  if (key !== "q" || event.shiftKey) {
    return false;
  }

  event.preventDefault();
  editor.pixelSelection.toggleQuickMask();
  return true;
};
