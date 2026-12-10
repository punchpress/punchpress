import { BRUSH_SIZE_RANGE } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { FieldRow, Section } from "./field-primitives";

type BooleanSetting = "antiAlias" | "contiguous" | "sampleAllLayers";

const SECTION_TITLES = {
  magicWand: "Magic Wand",
  quickSelection: "Quick Selection",
};

// Options for the pixel-sampling selection tools while one is active.
export const PixelSamplingFields = () => {
  const editor = useEditor();
  const { settings, tool } = useEditorValue((editor, state) => ({
    settings: editor.selectionToolSettings,
    tool: state.activeTool as string,
  }));

  if (!(tool === "magicWand" || tool === "quickSelection")) {
    return null;
  }

  return (
    <Section title={SECTION_TITLES[tool]}>
      {tool === "magicWand" ? (
        <FieldRow label="Tolerance">
          <ScrubSlider
            ariaLabel="Tolerance"
            max={255}
            min={0}
            onValueChange={(tolerance) => {
              editor.setSelectionToolSettings({ tolerance });
            }}
            size="field"
            value={settings.tolerance}
          />
        </FieldRow>
      ) : (
        <FieldRow label="Size">
          <ScrubSlider
            ariaLabel="Quick Selection size"
            max={BRUSH_SIZE_RANGE.max}
            min={BRUSH_SIZE_RANGE.min}
            onValueChange={(quickSelectionSize) => {
              editor.setSelectionToolSettings({ quickSelectionSize });
            }}
            scale="log"
            size="field"
            value={settings.quickSelectionSize}
          />
        </FieldRow>
      )}
      <SettingToggle label="Anti-alias" setting="antiAlias" />
      {tool === "magicWand" ? (
        <SettingToggle label="Contiguous" setting="contiguous" />
      ) : null}
      <SettingToggle label="Sample All Layers" setting="sampleAllLayers" />
    </Section>
  );
};

const SettingToggle = ({
  label,
  setting,
}: {
  label: string;
  setting: BooleanSetting;
}) => {
  const editor = useEditor();
  const pressed = useEditorValue(
    (editor) => editor.selectionToolSettings[setting]
  );

  return (
    <FieldRow label={label}>
      <Toggle
        aria-label={label}
        onPressedChange={(next) => {
          editor.setSelectionToolSettings({ [setting]: next });
        }}
        pressed={pressed}
        size="field"
        type="button"
      >
        {pressed ? "On" : "Off"}
      </Toggle>
    </FieldRow>
  );
};
