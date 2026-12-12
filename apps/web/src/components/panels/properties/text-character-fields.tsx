import type { Editor } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { FieldPair, FieldRow } from "./field-primitives";

// Both values are in 1/1000 em, like Tracking.
const CHARACTER_RANGE = { max: 1000, min: -1000 };
const CHARACTER_SCRUB_RANGE = { max: 300, min: -300 };

const selectKerning = (editor: Editor) => editor.getCharacterStyle("kerning");
const selectBaselineShift = (editor: Editor) =>
  editor.getCharacterStyle("baselineShift");
const selectIsEditing = (_: Editor, state: { editingNodeId: string | null }) =>
  Boolean(state.editingNodeId);

/**
 * Kerning and baseline shift for the caret or selected glyphs while editing
 * text. Using these fields keeps the text in edit mode.
 */
export const TextCharacterFields = () => {
  const editor = useEditor();
  const kerning = useEditorValue(selectKerning);
  const baselineShift = useEditorValue(selectBaselineShift);
  const isEditing = useEditorValue(selectIsEditing);
  // Edits made in edit mode already belong to the edit session's history.
  const history = usePropertyScrubHistory("edit baseline shift");
  const scrubHistory = isEditing ? {} : history;

  return (
    <div data-keeps-text-editing="">
      <FieldPair label="Character">
        <FieldRow label="Kerning">
          <ScrubSlider
            ariaLabel="Kerning"
            disabled={!kerning.enabled}
            max={CHARACTER_RANGE.max}
            min={CHARACTER_RANGE.min}
            onValueChange={(value) => {
              editor.setCharacterStyle("kerning", value);
            }}
            scrubMax={CHARACTER_SCRUB_RANGE.max}
            scrubMin={CHARACTER_SCRUB_RANGE.min}
            size="field"
            value={kerning.value}
          />
        </FieldRow>

        <FieldRow label="Baseline">
          <ScrubSlider
            ariaLabel="Baseline shift"
            disabled={!baselineShift.enabled}
            max={CHARACTER_RANGE.max}
            min={CHARACTER_RANGE.min}
            onValueChange={(value) => {
              editor.setCharacterStyle("baselineShift", value);
            }}
            scrubMax={CHARACTER_SCRUB_RANGE.max}
            scrubMin={CHARACTER_SCRUB_RANGE.min}
            size="field"
            value={baselineShift.value}
            {...scrubHistory}
          />
        </FieldRow>
      </FieldPair>
    </div>
  );
};
