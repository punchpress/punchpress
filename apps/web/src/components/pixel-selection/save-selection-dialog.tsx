import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useEditor } from "@/editor-react/use-editor";
import {
  PixelSelectionDialog,
  PixelSelectionDialogField,
} from "./pixel-selection-dialog";
import { runPixelSelectionAction } from "./run-pixel-selection-action";

/** Select > Save Selection: stores the selection as a named channel. */
export const SaveSelectionDialog = () => {
  const editor = useEditor();
  const [name, setName] = useState(() =>
    editor.pixelSelection.getNextChannelName()
  );

  const confirm = () => {
    editor.pixelSelection.closeDialog();
    runPixelSelectionAction(editor, "Save Selection", () =>
      editor.pixelSelection.saveSelection(name)
    );
  };

  return (
    <PixelSelectionDialog onConfirm={confirm} title="Save Selection">
      <PixelSelectionDialogField label="Name">
        <Input
          aria-label="Channel name"
          autoFocus
          nativeInput
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
          size="field"
          value={name}
        />
      </PixelSelectionDialogField>
    </PixelSelectionDialog>
  );
};
