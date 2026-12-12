import type { Editor, SelectionMode } from "@punchpress/engine";
import { RectangleIcon } from "@/components/canvas/tool-glyphs";
import {
  IntersectIcon,
  SubtractIcon,
  UniteIcon,
} from "@/components/icons/paths";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { FieldRow } from "../field-primitives";

const MODES: Record<
  SelectionMode,
  { icon: typeof RectangleIcon; label: string }
> = {
  add: { icon: UniteIcon, label: "Add to selection (Shift)" },
  intersect: {
    icon: IntersectIcon,
    label: "Intersect with selection (Shift+Option)",
  },
  replace: { icon: RectangleIcon, label: "New selection" },
  subtract: {
    icon: SubtractIcon,
    label: "Subtract from selection (Option)",
  },
};

// The active tool's own mode: Quick Selection offers New, Add, Subtract.
const selectModeOptions = (editor: Editor) => ({
  mode: editor.selectionMode,
  modes: editor.selectionModes as SelectionMode[],
});

export const SelectionModeField = () => {
  const editor = useEditor();
  const { mode, modes } = useEditorValue(selectModeOptions);

  return (
    <FieldRow label="Mode">
      <IconSegmentedControl
        className={modes.length === 3 ? "grid-cols-3" : "grid-cols-4"}
        onValueChange={(values) => {
          const next = values[0] as SelectionMode | undefined;

          if (next) {
            editor.setSelectionMode(next);
          }
        }}
        value={[mode]}
      >
        {modes.map((value: SelectionMode) => {
          const { icon: Icon, label } = MODES[value];

          return (
            <IconSegmentedControlItem
              aria-label={label}
              key={value}
              size="field"
              title={label}
              value={value}
            >
              <Icon />
            </IconSegmentedControlItem>
          );
        })}
      </IconSegmentedControl>
    </FieldRow>
  );
};
