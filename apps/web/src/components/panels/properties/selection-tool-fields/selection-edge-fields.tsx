import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { FieldRow } from "../field-primitives";

// Edge options most selection tools share; each tool's fields compose the
// ones Photoshop shows for it.
export const FeatherField = () => {
  const editor = useEditor();
  const feather = useEditorValue(
    (_, state) => state.selectionToolSettings.feather
  );

  return (
    <FieldRow label="Feather">
      <ScrubSlider
        ariaLabel="Feather"
        formatValue={(value) => `${value} px`}
        max={250}
        min={0}
        onValueChange={(value) => {
          editor.setSelectionToolSettings({ feather: value });
        }}
        size="field"
        value={feather}
      />
    </FieldRow>
  );
};

export const AntiAliasField = () => {
  const editor = useEditor();
  const antiAlias = useEditorValue(
    (_, state) => state.selectionToolSettings.antiAlias
  );

  return (
    <FieldRow label="Edges">
      <Toggle
        aria-label="Anti-alias"
        className="w-full"
        onPressedChange={(pressed) => {
          editor.setSelectionToolSettings({ antiAlias: pressed });
        }}
        pressed={antiAlias}
        size="field"
        title="Smooth selection edges"
        type="button"
      >
        Anti-alias
      </Toggle>
    </FieldRow>
  );
};
