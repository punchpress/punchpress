import type { Editor } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { FieldPair, FieldRow } from "./field-primitives";

const CHARACTER_RANGE = { max: 1000, min: -1000 };
const CHARACTER_SCRUB_RANGE = { max: 300, min: -300 };

const selectCharacterFields = (
  editor: Editor,
  state: { editingNodeId: string | null }
) => {
  const kerning = editor.tools.textEditing.getCharacterStyle("kerning");
  const baselineShift =
    editor.tools.textEditing.getCharacterStyle("baselineShift");

  return {
    baselineShiftEnabled: baselineShift.enabled,
    baselineShiftValue: baselineShift.value,
    isEditing: Boolean(state.editingNodeId),
    kerningEnabled: kerning.enabled,
    kerningValue: kerning.value,
  };
};

export const TextCharacterFields = () => {
  const editor = useEditor();
  const fields = useEditorValue(selectCharacterFields);
  const history = usePropertyScrubHistory("edit baseline shift");
  const scrubHistory = fields.isEditing ? {} : history;

  return (
    <div data-keeps-text-editing="">
      <FieldPair label="Character">
        <FieldRow label="Kerning">
          <ScrubSlider
            ariaLabel="Kerning"
            disabled={!fields.kerningEnabled}
            max={CHARACTER_RANGE.max}
            min={CHARACTER_RANGE.min}
            onValueChange={(value) => {
              editor.tools.textEditing.setCharacterStyle("kerning", value);
            }}
            scrubMax={CHARACTER_SCRUB_RANGE.max}
            scrubMin={CHARACTER_SCRUB_RANGE.min}
            size="field"
            value={fields.kerningValue}
          />
        </FieldRow>

        <FieldRow label="Baseline">
          <ScrubSlider
            ariaLabel="Baseline shift"
            disabled={!fields.baselineShiftEnabled}
            max={CHARACTER_RANGE.max}
            min={CHARACTER_RANGE.min}
            onValueChange={(value) => {
              editor.tools.textEditing.setCharacterStyle(
                "baselineShift",
                value
              );
            }}
            scrubMax={CHARACTER_SCRUB_RANGE.max}
            scrubMin={CHARACTER_SCRUB_RANGE.min}
            size="field"
            value={fields.baselineShiftValue}
            {...scrubHistory}
          />
        </FieldRow>
      </FieldPair>
    </div>
  );
};
