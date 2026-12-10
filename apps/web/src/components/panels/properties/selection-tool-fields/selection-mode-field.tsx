import type { SelectionMode } from "@punchpress/engine";
import {
  SquareIcon,
  SquaresIntersect,
  SquaresSubtract,
  SquaresUnite,
} from "lucide-react";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { FieldRow } from "../field-primitives";

const MODES: { icon: typeof SquareIcon; label: string; mode: SelectionMode }[] =
  [
    { icon: SquareIcon, label: "New selection", mode: "replace" },
    { icon: SquaresUnite, label: "Add to selection (Shift)", mode: "add" },
    {
      icon: SquaresSubtract,
      label: "Subtract from selection (Option)",
      mode: "subtract",
    },
    {
      icon: SquaresIntersect,
      label: "Intersect with selection (Shift+Option)",
      mode: "intersect",
    },
  ];

export const SelectionModeField = () => {
  const editor = useEditor();
  const mode = useEditorValue((_, state) => state.selectionToolSettings.mode);

  return (
    <FieldRow label="Mode">
      <IconSegmentedControl
        className="grid-cols-4"
        onValueChange={(values) => {
          const next = values[0] as SelectionMode | undefined;

          if (next) {
            editor.setSelectionToolSettings({ mode: next });
          }
        }}
        value={[mode]}
      >
        {MODES.map(({ icon: Icon, label, mode: value }) => (
          <IconSegmentedControlItem
            aria-label={label}
            key={value}
            size="field"
            title={label}
            value={value}
          >
            <Icon />
          </IconSegmentedControlItem>
        ))}
      </IconSegmentedControl>
    </FieldRow>
  );
};
