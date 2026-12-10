import { resolvePixelTarget } from "./pixel-target";

/**
 * Select menu, Edit > Fill, and Image > Crop, addressed by id so menus and
 * the command palette share one table. Commands another module provides
 * (Color Range, Select Subject, Modify, Transform Selection, Quick Mask)
 * light up when `editor.pixelSelection` gains the named method.
 */
export const PIXEL_SELECTION_COMMAND_IDS = [
  "select-all",
  "deselect",
  "reselect",
  "inverse",
  "color-range",
  "select-subject",
  "feather",
  "expand",
  "contract",
  "smooth",
  "border",
  "transform-selection",
  "quick-mask",
  "save-selection",
  "load-selection",
  "fill",
  "crop",
] as const;

export type PixelSelectionCommandId =
  (typeof PIXEL_SELECTION_COMMAND_IDS)[number];

/** Commands that ask for input first; the app renders their dialog. */
export type PixelSelectionDialogId =
  | "border"
  | "color-range"
  | "contract"
  | "expand"
  | "feather"
  | "fill"
  | "load-selection"
  | "save-selection"
  | "smooth";

type Command = {
  canRun: (editor) => boolean;
  run: (editor) => unknown;
};

const hasSelection = (editor) => editor.pixelSelection.isActive;
const hasPlane = (editor) => Boolean(editor.pixelSelection.getPlane());
const hasPixelTarget = (editor) => Boolean(resolvePixelTarget(editor));

const call = (method: string, canRun: (editor) => boolean): Command => ({
  canRun: (editor) =>
    typeof editor.pixelSelection[method] === "function" && canRun(editor),
  run: (editor) => editor.pixelSelection[method](),
});

const dialog = (
  id: PixelSelectionDialogId,
  canRun: (editor) => boolean,
  method?: string
): Command => ({
  canRun: (editor) =>
    (!method || typeof editor.pixelSelection[method] === "function") &&
    canRun(editor),
  run: (editor) => editor.pixelSelection.openDialog(id),
});

const COMMANDS: Record<PixelSelectionCommandId, Command> = {
  border: dialog("border", hasSelection, "border"),
  "color-range": dialog("color-range", hasPlane, "selectColorRange"),
  contract: dialog("contract", hasSelection, "contract"),
  crop: call("crop", hasSelection),
  deselect: call("deselect", (editor) =>
    Boolean(editor.pixelSelection.current)
  ),
  expand: dialog("expand", hasSelection, "expand"),
  feather: dialog("feather", hasSelection, "feather"),
  fill: dialog("fill", hasPixelTarget),
  inverse: call("invert", hasSelection),
  "load-selection": dialog(
    "load-selection",
    (editor) => editor.pixelSelection.getChannels().length > 0
  ),
  "quick-mask": call("toggleQuickMask", hasPlane),
  reselect: call("reselect", (editor) =>
    Boolean(editor.pixelSelection.previous)
  ),
  "save-selection": dialog("save-selection", hasSelection),
  "select-all": call("selectAll", hasPlane),
  "select-subject": call("selectSubject", hasPlane),
  smooth: dialog("smooth", hasSelection, "smooth"),
  "transform-selection": call("transformSelection", hasSelection),
};

export const canRunPixelSelectionCommand = (
  editor,
  id: PixelSelectionCommandId
) => COMMANDS[id]?.canRun(editor) ?? false;

/** The command's own result (a Promise for async ones); false when it cannot run. */
export const runPixelSelectionCommand = (
  editor,
  id: PixelSelectionCommandId
): unknown =>
  canRunPixelSelectionCommand(editor, id) ? COMMANDS[id].run(editor) : false;
