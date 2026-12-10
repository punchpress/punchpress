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

/** Enter commits and Esc cancels an open Transform Selection. */
export const handleSelectionTransformKeyDown = (editor, event, key) => {
  const { transform } = editor.pixelSelection;

  if (!transform.session || (key !== "enter" && key !== "escape")) {
    return false;
  }

  event.preventDefault();
  if (key === "enter") {
    transform.commit();
  } else {
    transform.cancel();
  }
  return true;
};

/** Q toggles Quick Mask, as in Photoshop, whatever tool is active. */
export const handleQuickMaskKeyDown = (editor, event, key) => {
  if (key !== "q" || event.shiftKey) {
    return false;
  }

  event.preventDefault();
  editor.pixelSelection.toggleQuickMask();
  return true;
};
