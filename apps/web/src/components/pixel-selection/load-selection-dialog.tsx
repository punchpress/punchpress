import type { Editor, SelectionChannel } from "@punchpress/engine";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Radio, RadioGroup } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import {
  PixelSelectionDialog,
  PixelSelectionDialogCheck,
  PixelSelectionDialogField,
} from "./pixel-selection-dialog";
import { runPixelSelectionAction } from "./run-pixel-selection-action";

type LoadMode = "add" | "intersect" | "replace" | "subtract";

const OPERATIONS: { label: string; value: LoadMode }[] = [
  { label: "New Selection", value: "replace" },
  { label: "Add to Selection", value: "add" },
  { label: "Subtract from Selection", value: "subtract" },
  { label: "Intersect with Selection", value: "intersect" },
];

const selectChannels = (editor: Editor): SelectionChannel[] =>
  editor.pixelSelection.getChannels();

/** Select > Load Selection: combines a saved channel into the selection. */
export const LoadSelectionDialog = () => {
  const editor = useEditor();
  const channels = useEditorValue(selectChannels) as SelectionChannel[];
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [invert, setInvert] = useState(false);
  const [mode, setMode] = useState<LoadMode>("replace");
  const channel =
    channels.find((entry) => entry.id === chosenId) ?? channels[0] ?? null;

  const confirm = () => {
    editor.pixelSelection.closeDialog();

    if (channel) {
      runPixelSelectionAction(editor, "Load Selection", () =>
        editor.pixelSelection.loadSelection(channel.id, { invert, mode })
      );
    }
  };

  const deleteChannel = () => {
    if (!channel) {
      return;
    }

    editor.pixelSelection.deleteChannel(channel.id);

    if (channels.length <= 1) {
      editor.pixelSelection.closeDialog();
    }
  };

  return (
    <PixelSelectionDialog
      extraAction={
        <Button
          disabled={!channel}
          onClick={deleteChannel}
          size="chrome"
          type="button"
          variant="destructive-outline"
        >
          Delete Channel
        </Button>
      }
      onConfirm={confirm}
      title="Load Selection"
    >
      <PixelSelectionDialogField label="Channel">
        <Select onValueChange={setChosenId} value={channel?.id ?? null}>
          <SelectTrigger aria-label="Channel" size="field">
            <SelectValue>{() => channel?.name ?? "No channels"}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {channels.map((entry) => (
              <SelectItem key={entry.id} value={entry.id}>
                {entry.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PixelSelectionDialogField>
      <PixelSelectionDialogField>
        <PixelSelectionDialogCheck>
          <Checkbox checked={invert} onCheckedChange={setInvert} />
          Invert
        </PixelSelectionDialogCheck>
      </PixelSelectionDialogField>
      <PixelSelectionDialogField label="Operation">
        <RadioGroup
          aria-label="Operation"
          onValueChange={(value: unknown) => setMode(value as LoadMode)}
          value={mode}
        >
          {OPERATIONS.map((operation) => (
            <PixelSelectionDialogCheck key={operation.value}>
              <Radio value={operation.value} />
              {operation.label}
            </PixelSelectionDialogCheck>
          ))}
        </RadioGroup>
      </PixelSelectionDialogField>
    </PixelSelectionDialog>
  );
};
