import type { Editor } from "../../editor";
import type { FillContents } from "../../raster/pixel-selection/pixel-operations";
import { resolvePixelTarget } from "../../raster/pixel-selection/pixel-target";

const ERASE_KEYS = new Set(["backspace", "delete"]);

/**
 * Photoshop's selection-aware Delete and Fill keys. With a visible Pixel
 * Selection, or in Quick Mask, they own Delete/Backspace even when nothing
 * can be cleared, so the key never deletes the layer under a selection.
 */
export const handlePixelOperationShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  // Without a fillable selection ⇧F5 stays the browser's hard reload.
  if (event.code === "F5" && event.shiftKey) {
    return editor.pixelSelection.canRun("fill")
      ? openFillDialog(editor, event)
      : false;
  }

  if (!(
    ERASE_KEYS.has(key) &&
    (editor.pixelSelection.isActive || editor.pixelSelection.isQuickMask)
  )) {
    return false;
  }

  if (editor.pathEditingNodeId) {
    return false;
  }

  event.preventDefault();

  if (event.shiftKey) {
    return openFillDialog(editor, event);
  }

  const fill = getFillContents(event);

  if (resolvePixelTarget(editor)) {
    if (fill) {
      void editor.pixelSelection.fill({ contents: fill });
    } else {
      void editor.pixelSelection.clear();
    }
  }

  return true;
};

const getFillContents = (event: KeyboardEvent): FillContents | null => {
  if (event.altKey) {
    return "foreground";
  }

  return event.metaKey || event.ctrlKey ? "background" : null;
};

const openFillDialog = (editor: Editor, event: KeyboardEvent) => {
  event.preventDefault();
  editor.pixelSelection.run("fill");
  return true;
};
