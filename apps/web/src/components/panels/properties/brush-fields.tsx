import { PERF_COUNTERS } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type OptionControl,
  useToolOptions,
} from "../../../editor-react/use-options";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { ColorField, FieldRow, Section } from "./field-primitives";

// Rendered from the active Brush or Eraser tool's option schema. Everyday
// controls stay visible; advanced tip dynamics sit in a collapsed section.
export const BrushFields = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const group = useToolOptions();

  if (!group) {
    return null;
  }

  const renderRow = (option: OptionControl) => (
    <BrushOptionRow key={option.spec.id} option={option} />
  );

  return (
    <>
      <Section title={group.label}>
        {group.options.filter((option) => !option.spec.advanced).map(renderRow)}
      </Section>

      <Section defaultOpen={false} title="Dynamics">
        {group.options.filter((option) => option.spec.advanced).map(renderRow)}
      </Section>
    </>
  );
};

const BrushOptionRow = ({ option }: { option: OptionControl }) => {
  const { spec, value } = option;
  const current = value.type === "shared" ? value.value : undefined;

  if (spec.kind === "enum") {
    const selected = spec.values.find((entry) => entry.value === current);

    return (
      <FieldRow label={spec.label}>
        <Select onValueChange={option.set} value={current as string}>
          <SelectTrigger aria-label={`Brush ${spec.id}`} size="field">
            <SelectValue>{() => selected?.label ?? null}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {spec.values.map((entry) => (
              <SelectItem key={entry.value} value={entry.value}>
                {entry.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldRow>
    );
  }

  if (spec.kind === "color") {
    return (
      <FieldRow label={spec.label}>
        <ColorField
          onChange={option.set}
          stateKey="brush-color"
          value={current as string}
        />
      </FieldRow>
    );
  }

  if (!(spec.kind === "range" || spec.kind === "number")) {
    return null;
  }

  // Percent options store 0–1 and show 0–100.
  const scale = spec.unit === "percent" ? 100 : 1;
  const display = UNIT_FORMATS[spec.unit ?? ""];
  const numeric = Number(current) * scale;

  return (
    <FieldRow label={spec.label}>
      <ScrubSlider
        ariaLabel={`Brush ${spec.label.toLowerCase()}`}
        formatValue={display}
        max={(spec.max ?? 0) * scale}
        min={(spec.min ?? 0) * scale}
        onValueChange={(next) => option.set(next / scale)}
        scale={spec.curve}
        size="field"
        value={display ? Math.round(numeric) : numeric}
      />
    </FieldRow>
  );
};

const UNIT_FORMATS: Record<string, ((value: number) => string) | undefined> = {
  deg: (value) => `${Math.round(value)}°`,
  percent: (value) => `${Math.round(value)}%`,
};
