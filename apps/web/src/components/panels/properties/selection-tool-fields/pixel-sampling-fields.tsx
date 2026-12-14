import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { FieldRow } from "../field-primitives";

type BooleanSetting = "antiAlias" | "contiguous" | "sampleAllLayers";

export const PixelSamplingFields = () => {
  const editor = useEditor();
  const { settings, tool } = useEditorValue((editor, state) => ({
    settings: editor.tools.selectionToolSettings,
    tool: state.activeTool as string,
  }));

  return (
    <>
      {tool === "magicWand" ? (
        <FieldRow label="Tolerance">
          <ScrubSlider
            ariaLabel="Tolerance"
            max={255}
            min={0}
            onValueChange={(tolerance) => {
              editor.tools.setSelectionToolSettings({ tolerance });
            }}
            size="field"
            value={settings.tolerance}
          />
        </FieldRow>
      ) : (
        <FieldRow label="Size">
          <ScrubSlider
            ariaLabel="Quick Selection size"
            max={editor.raster.brushSizeRange.max}
            min={editor.raster.brushSizeRange.min}
            onValueChange={(quickSelectionSize) => {
              editor.tools.setSelectionToolSettings({ quickSelectionSize });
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
    </>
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
    (editor) => editor.tools.selectionToolSettings[setting]
  );

  return (
    <FieldRow label={label}>
      <Toggle
        aria-label={label}
        onPressedChange={(next) => {
          editor.tools.setSelectionToolSettings({ [setting]: next });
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
