import type { FillContents } from "@punchpress/engine";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { ColorPickerField } from "@/components/ui/color-picker/color-picker-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEditor } from "@/editor-react/use-editor";
import {
  PixelSelectionDialog,
  PixelSelectionDialogCheck,
  PixelSelectionDialogField,
} from "./pixel-selection-dialog";
import { runPixelSelectionAction } from "./run-pixel-selection-action";

type ContentsChoice = Exclude<FillContents, { color: string }> | "color";

const CONTENTS_OPTIONS: { label: string; value: ContentsChoice }[] = [
  { label: "Foreground Color", value: "foreground" },
  { label: "Background Color", value: "background" },
  { label: "Color…", value: "color" },
  { label: "Black", value: "black" },
  { label: "50% Gray", value: "gray" },
  { label: "White", value: "white" },
];

/** Edit > Fill (⇧F5 / ⇧⌫). */
export const FillDialog = () => {
  const editor = useEditor();
  const [contents, setContents] = useState<ContentsChoice>("foreground");
  const [color, setColor] = useState("#000000");
  const [opacity, setOpacity] = useState("100");
  const [preserveTransparency, setPreserveTransparency] = useState(false);

  const confirm = () => {
    const percent = Number.parseFloat(opacity);
    const options = {
      contents: contents === "color" ? { color } : contents,
      opacity: Number.isFinite(percent) ? percent / 100 : 1,
      preserveTransparency,
    };

    editor.pixelSelection.closeDialog();
    runPixelSelectionAction(editor, "Fill", () =>
      editor.pixelSelection.fill(options)
    );
  };

  return (
    <PixelSelectionDialog onConfirm={confirm} title="Fill">
      <PixelSelectionDialogField label="Contents">
        <Select
          onValueChange={(value) => setContents(value as ContentsChoice)}
          value={contents}
        >
          <SelectTrigger aria-label="Contents" size="field">
            <SelectValue>
              {() =>
                CONTENTS_OPTIONS.find((option) => option.value === contents)
                  ?.label
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {CONTENTS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PixelSelectionDialogField>
      {contents === "color" ? (
        <PixelSelectionDialogField label="Color">
          <ColorPickerField onChange={setColor} size="field" value={color} />
        </PixelSelectionDialogField>
      ) : null}
      <PixelSelectionDialogField label="Opacity">
        <Input
          aria-label="Opacity"
          className="w-16"
          max={100}
          min={0}
          nativeInput
          onChange={(event) => setOpacity(event.target.value)}
          size="field"
          type="number"
          value={opacity}
        />
        <span className="text-muted-foreground text-(length:--chrome-text)">
          %
        </span>
      </PixelSelectionDialogField>
      <PixelSelectionDialogField>
        <PixelSelectionDialogCheck>
          <Checkbox
            checked={preserveTransparency}
            onCheckedChange={setPreserveTransparency}
          />
          Preserve Transparency
        </PixelSelectionDialogCheck>
      </PixelSelectionDialogField>
    </PixelSelectionDialog>
  );
};
