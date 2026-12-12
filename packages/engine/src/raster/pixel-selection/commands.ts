import type { Editor } from "../../editor";
import { resolvePixelTarget } from "./pixel-target";

/**
 * Engine commands for the pixel operations this module owns: the dialog
 * ones open `editor.pixelSelection.dialog` for the app to render. The app's
 * Select command registry wraps these with labels and menu placement.
 */
export const PIXEL_SELECTION_COMMAND_IDS = [
  "crop",
  "fill",
  "load-selection",
  "save-selection",
] as const;

export type PixelSelectionCommandId =
  (typeof PIXEL_SELECTION_COMMAND_IDS)[number];

/** Commands that ask for input first; the app renders their dialog. */
export type PixelSelectionDialogId =
  | "fill"
  | "load-selection"
  | "save-selection";

type Command = {
  canRun: (editor: Editor) => boolean;
  run: (editor: Editor) => unknown;
};

const dialog = (
  id: PixelSelectionDialogId,
  canRun: (editor: Editor) => boolean
): Command => ({
  canRun,
  run: (editor) => editor.pixelSelection.openDialog(id),
});

const COMMANDS: Record<PixelSelectionCommandId, Command> = {
  crop: {
    canRun: (editor) =>
      editor.pixelSelection.isActive && !editor.pixelSelection.isQuickMask,
    run: (editor) => editor.pixelSelection.crop(),
  },
  fill: dialog("fill", (editor) => Boolean(resolvePixelTarget(editor))),
  "load-selection": dialog(
    "load-selection",
    (editor) => editor.pixelSelection.getChannels().length > 0
  ),
  "save-selection": dialog("save-selection", (editor) =>
    Boolean(editor.pixelSelection.isActive)
  ),
};

export const canRunPixelSelectionCommand = (
  editor: Editor,
  id: PixelSelectionCommandId
) => COMMANDS[id]?.canRun(editor) ?? false;

/** The command's own result (a Promise for async ones); false when it cannot run. */
export const runPixelSelectionCommand = (
  editor: Editor,
  id: PixelSelectionCommandId
): unknown =>
  canRunPixelSelectionCommand(editor, id) ? COMMANDS[id].run(editor) : false;
