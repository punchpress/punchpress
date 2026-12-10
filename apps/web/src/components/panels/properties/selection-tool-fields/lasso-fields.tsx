import type { LassoKind } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { LASSO_OPTIONS } from "../../../canvas/canvas-tools";
import { FieldRow } from "../field-primitives";
import { AntiAliasField, FeatherField } from "./selection-edge-fields";
import { ToolVariantField } from "./tool-variant-field";

// Magnetic Lasso options, in the units Photoshop shows.
const MAGNETIC_FIELDS = [
  {
    format: (value: number) => `${value} px`,
    key: "width",
    label: "Width",
    range: { max: 256, min: 1 },
    scale: 1,
  },
  {
    format: (value: number) => `${value}%`,
    key: "contrast",
    label: "Contrast",
    range: { max: 100, min: 1 },
    scale: 100,
  },
  {
    format: (value: number) => `${value}`,
    key: "frequency",
    label: "Frequency",
    range: { max: 100, min: 0 },
    scale: 1,
  },
] as const;

export const LassoFields = () => {
  const editor = useEditor();
  const lassoKind = useEditorValue(
    (_, state) => state.selectionToolSettings.lassoKind
  );

  return (
    <>
      <ToolVariantField
        onChange={(key) => {
          editor.setSelectionToolSettings({ lassoKind: key as LassoKind });
        }}
        value={lassoKind}
        variants={LASSO_OPTIONS}
      />
      <FeatherField />
      <AntiAliasField />
      {lassoKind === "magnetic" ? <MagneticLassoFields /> : null}
    </>
  );
};

const MagneticLassoFields = () => {
  const editor = useEditor();
  const magnetic = useEditorValue(
    (_, state) => state.selectionToolSettings.magnetic
  );

  return MAGNETIC_FIELDS.map((field) => (
    <FieldRow key={field.key} label={field.label}>
      <ScrubSlider
        ariaLabel={`Magnetic ${field.label.toLowerCase()}`}
        formatValue={field.format}
        max={field.range.max}
        min={field.range.min}
        onValueChange={(value) => {
          editor.setSelectionToolSettings({
            magnetic: { ...magnetic, [field.key]: value / field.scale },
          });
        }}
        size="field"
        value={Math.round(magnetic[field.key] * field.scale)}
      />
    </FieldRow>
  ));
};
