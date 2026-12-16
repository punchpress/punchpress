import type { Editor, ModifyCommand } from "@punchpress/engine";
import { BucketIcon, PipetteIcon } from "@/components/icons/color";
import { CropIcon } from "@/components/icons/documents";
import { FaceIcon } from "@/components/icons/system";
import {
  closeEditorToast,
  showEditorToast,
} from "@/components/ui/editor-toasts";
import { freeTransformShortcut } from "@/platform/free-transform-shortcut";
import { openModifySelectionDialog } from "./modify-selection-dialog-store";

const hasPlane = (editor: Editor) => Boolean(editor.pixelSelection.getPlane());
const hasSelection = (editor: Editor) => editor.pixelSelection.isActive;

const modify = <Id extends string>(
  id: Id,
  command: ModifyCommand,
  label: string,
  shortcut?: string
) => ({
  canRun: hasSelection,
  id,
  keywords: ["selection", "modify", command],
  label,
  run: (editor: Editor) => {
    if (!editor.pixelSelection.isActive) {
      return false;
    }

    openModifySelectionDialog(command);
    return true;
  },
  shortcut,
});

export const SELECT_COMMANDS = [
  {
    canRun: (editor: Editor) => editor.pixelSelection.edit.canTransform,
    group: "Edit",
    icon: CropIcon,
    id: "edit.transform",
    keywords: ["pixels", "resize", "rotate", "distort", "perspective"],
    label: "Free Transform",
    run: (editor: Editor) => editor.pixelSelection.edit.begin(),
    shortcut: freeTransformShortcut.keys,
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.edit.canAdjust,
    group: "Image",
    icon: PipetteIcon,
    id: "image.brightness",
    keywords: ["adjust", "pixels", "color"],
    label: "Brightness / Contrast…",
    run: (editor: Editor) =>
      editor.pixelSelection.edit.begin("Brightness / Contrast"),
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.edit.canAdjust,
    group: "Image",
    icon: PipetteIcon,
    id: "image.hue",
    keywords: ["adjust", "pixels", "color"],
    label: "Hue / Saturation…",
    run: (editor: Editor) =>
      editor.pixelSelection.edit.begin("Hue / Saturation"),
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.edit.canAdjust,
    group: "Image",
    icon: PipetteIcon,
    id: "image.levels",
    keywords: ["adjust", "pixels", "color"],
    label: "Levels…",
    run: (editor: Editor) => editor.pixelSelection.edit.begin("Levels"),
  },
  {
    canRun: hasPlane,
    id: "select.all",
    keywords: ["select", "all", "pixels"],
    label: "All",
    run: (editor: Editor) => editor.pixelSelection.selectAll(),
    shortcut: "⌘A",
  },
  {
    canRun: (editor: Editor) => Boolean(editor.pixelSelection.current),
    id: "select.deselect",
    keywords: ["select", "none", "clear"],
    label: "Deselect",
    run: (editor: Editor) => editor.pixelSelection.deselect(),
    shortcut: "⌘D",
  },
  {
    canRun: (editor: Editor) => Boolean(editor.pixelSelection.previous),
    id: "select.reselect",
    keywords: ["select", "restore"],
    label: "Reselect",
    run: (editor: Editor) => editor.pixelSelection.reselect(),
    shortcut: "⇧⌘D",
  },
  {
    canRun: hasSelection,
    id: "select.inverse",
    keywords: ["select", "invert"],
    label: "Inverse",
    run: (editor: Editor) => editor.pixelSelection.invert(),
    shortcut: "⇧⌘I",
  },
  {
    canRun: hasPlane,
    icon: PipetteIcon,
    id: "select.color-range",
    keywords: ["select", "color range", "pixels", "eyedropper"],
    label: "Color Range…",
    shortcut: undefined,
    run: (editor: Editor) => {
      if (!editor.pixelSelection.colorRange.open()) {
        showEditorToast(editor, {
          message: "Pick a layer on a Frame or a Raster first.",
        });
      }
    },
  },
  {
    canRun: hasPlane,
    icon: FaceIcon,
    id: "select.subject",
    keywords: ["select", "subject", "cut out", "pixels"],
    label: "Select Subject",
    shortcut: undefined,
    run: async (editor: Editor) => {
      const loading = showEditorToast(editor, {
        message: "Selecting subject…",
        timeout: 0,
        type: "loading",
      });

      try {
        const selected = await editor.pixelSelection.selectSubject();

        if (!selected) {
          showEditorToast(editor, {
            message: "Could not find a subject to select.",
          });
        }
      } catch {
        showEditorToast(editor, {
          message: "Select Subject failed.",
          type: "error",
        });
      } finally {
        closeEditorToast(editor, loading);
      }
    },
  },
  modify("select.modify.feather", "feather", "Feather…", "⇧F6"),
  modify("select.modify.expand", "expand", "Expand…"),
  modify("select.modify.contract", "contract", "Contract…"),
  modify("select.modify.smooth", "smooth", "Smooth…"),
  modify("select.modify.border", "border", "Border…"),
  {
    canRun: hasSelection,
    id: "select.transform",
    keywords: ["selection", "scale", "rotate", "resize"],
    label: "Transform Selection",
    run: (editor: Editor) => editor.pixelSelection.transform.begin(),
    shortcut: undefined,
  },
  {
    canRun: hasPlane,
    id: "select.quick-mask",
    keywords: ["selection", "mask", "paint"],
    label: "Edit in Quick Mask Mode",
    run: (editor: Editor) => editor.pixelSelection.toggleQuickMask(),
    shortcut: "Q",
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.canRun("save-selection"),
    id: "select.save",
    keywords: ["selection", "channel", "alpha", "save"],
    label: "Save Selection…",
    run: (editor: Editor) => editor.pixelSelection.run("save-selection"),
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.canRun("load-selection"),
    id: "select.load",
    keywords: ["selection", "channel", "alpha", "load"],
    label: "Load Selection…",
    run: (editor: Editor) => editor.pixelSelection.run("load-selection"),
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.canRun("fill"),
    group: "Edit",
    icon: BucketIcon,
    id: "edit.fill",
    keywords: ["fill", "paint", "color", "selection"],
    label: "Fill…",
    run: (editor: Editor) => editor.pixelSelection.run("fill"),
    shortcut: "⇧F5",
  },
  {
    canRun: (editor: Editor) => editor.pixelSelection.canRun("crop"),
    group: "Image",
    icon: CropIcon,
    id: "image.crop",
    keywords: ["crop", "trim", "image", "selection"],
    label: "Crop",
    run: (editor: Editor) => editor.pixelSelection.run("crop"),
  },
] as const;

export type SelectCommandId = (typeof SELECT_COMMANDS)[number]["id"];

const findCommand = (id: SelectCommandId) =>
  SELECT_COMMANDS.find((command) => command.id === id);

export const canRunSelectCommand = (editor: Editor, id: SelectCommandId) =>
  !editor.pixelSelection.isModal && (findCommand(id)?.canRun(editor) ?? false);

export const runSelectCommand = (editor: Editor, id: SelectCommandId) =>
  canRunSelectCommand(editor, id)
    ? (findCommand(id)?.run(editor) ?? false)
    : false;
