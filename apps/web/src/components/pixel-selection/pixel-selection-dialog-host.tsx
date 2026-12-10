import type { PixelSelectionDialogId } from "@punchpress/engine";
import type { ComponentType } from "react";
import { useEditorPreviewValue } from "@/editor-react/use-editor-preview-value";
import { FillDialog } from "./fill-dialog";
import { LoadSelectionDialog } from "./load-selection-dialog";
import { SaveSelectionDialog } from "./save-selection-dialog";

// Dialog commands set `editor.pixelSelection.dialog`; each id maps to the
// component that collects its input. Unmapped ids render nothing.
const PIXEL_SELECTION_DIALOGS: Partial<
  Record<PixelSelectionDialogId, ComponentType>
> = {
  fill: FillDialog,
  "load-selection": LoadSelectionDialog,
  "save-selection": SaveSelectionDialog,
};

export const PixelSelectionDialogHost = () => {
  const dialog = useEditorPreviewValue(
    (editor) => editor.pixelSelection.dialog
  );
  const Content = dialog ? PIXEL_SELECTION_DIALOGS[dialog] : null;

  return Content ? <Content key={dialog} /> : null;
};
