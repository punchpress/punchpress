import {
  BRUSH_SIZE_RANGE,
  PERF_COUNTERS,
  RASTER_BRUSH_PRESETS,
} from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import {
  BRUSH_CORE_PERCENT_FIELDS,
  BRUSH_DYNAMICS_FIELDS,
  type BrushScrubField,
} from "./brush-field-specs";
import { ColorField, FieldRow, Section } from "./field-primitives";

// Everyday controls stay visible; tip dynamics sit in a collapsed section.
export const BrushFields = ({ tool }: { tool: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  // Stored settings and preset id, both stable until a brush edit.
  const { presetId, settings } = useEditorValue((editor) => {
    return {
      presetId: editor.getBrushToolPresetId(tool),
      settings: editor.getBrushToolSettings(tool),
    };
  });
  const selectedPreset = RASTER_BRUSH_PRESETS.find(
    (preset) => preset.id === presetId
  );

  if (!settings) {
    return null;
  }

  return (
    <>
      <Section title={tool === "eraser" ? "Eraser" : "Brush"}>
        <FieldRow label="Preset">
          <Select
            onValueChange={(nextPresetId) => {
              editor.selectBrushPreset(nextPresetId, tool);
            }}
            value={presetId}
          >
            <SelectTrigger aria-label="Brush preset" size="field">
              <SelectValue>{() => selectedPreset?.name ?? null}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RASTER_BRUSH_PRESETS.map((preset) => (
                <SelectItem key={preset.id} value={preset.id}>
                  {preset.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FieldRow>

        {tool === "eraser" ? null : (
          <FieldRow label="Color">
            <ColorField
              onChange={(color) => editor.setBrushSettings({ color }, tool)}
              stateKey="brush-color"
              value={settings.color}
            />
          </FieldRow>
        )}

        <FieldRow label="Size">
          <ScrubSlider
            ariaLabel="Brush size"
            max={BRUSH_SIZE_RANGE.max}
            min={BRUSH_SIZE_RANGE.min}
            onValueChange={(size) => {
              editor.setBrushSettings({ size }, tool);
            }}
            scale="log"
            size="field"
            value={settings.size}
          />
        </FieldRow>

        {BRUSH_CORE_PERCENT_FIELDS.map((field) => (
          <BrushScrubRow
            field={field}
            key={field.key}
            settings={settings}
            tool={tool}
          />
        ))}
      </Section>

      <Section defaultOpen={false} title="Dynamics">
        {BRUSH_DYNAMICS_FIELDS.map((field) => (
          <BrushScrubRow
            field={field}
            key={field.key}
            settings={settings}
            tool={tool}
          />
        ))}
      </Section>
    </>
  );
};

const BrushScrubRow = ({
  field,
  settings,
  tool,
}: {
  field: BrushScrubField;
  settings: Record<string, number>;
  tool: string;
}) => {
  const editor = useEditor();
  const scale = field.scale ?? 1;

  return (
    <FieldRow label={field.label}>
      <ScrubSlider
        ariaLabel={`Brush ${field.label.toLowerCase()}`}
        formatValue={field.format}
        max={field.range.max}
        min={field.range.min}
        onValueChange={(value) => {
          editor.setBrushSettings({ [field.key]: value / scale }, tool);
        }}
        size="field"
        value={Math.round(settings[field.key] * scale)}
      />
    </FieldRow>
  );
};
