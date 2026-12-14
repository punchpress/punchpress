import {
  FieldRow,
  Section,
} from "@/components/panels/properties/field-primitives";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { type ExportSettings, validDpi } from "@/platform/export-plan";
import type { Size } from "@/platform/export-size";
import type { ExportSources } from "@/platform/use-export-sources";
import { ExportChoice } from "./export-choice";

interface Props {
  settings: ExportSettings;
  update: (patch: Partial<ExportSettings>) => void;
}
const Pick = <Value extends string>({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: Value;
  options: { value: Value; label: string }[];
  change: (next: Value) => void;
}) => (
  <FieldRow label={label}>
    {options.length === 1 ? (
      <div
        className="truncate px-(--field-px) leading-(--field-height)"
        title={options[0].label}
      >
        {options[0].label}
      </div>
    ) : (
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          if (next !== null) change(next);
        }}
      >
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectPopup alignItemWithTrigger={false}>
          {options.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
    )}
  </FieldRow>
);

export const ExportFileSettings = ({
  settings,
  update,
  sources,
  choose,
}: Props & { sources: ExportSources; choose: (key: string) => void }) => (
  <Section title="File settings">
    <Pick
      label="Source"
      options={sources.options}
      value={sources.key}
      change={choose}
    />
    <ExportChoice
      label="Format"
      value={settings.format}
      options={[
        { label: "PNG", value: "png" },
        { label: "JPG", value: "jpg" },
        { label: "SVG", value: "svg" },
      ]}
      change={(format) => update({ format })}
    />
    {settings.format === "jpg" ? (
      <FieldRow label="Quality">
        <div className="flex items-center gap-3 px-0.5">
          <Slider
            aria-label="JPEG quality"
            min={1}
            max={100}
            value={settings.quality}
            onChange={(quality) => {
              if (typeof quality === "number") update({ quality });
            }}
            showValue={false}
            trackStyle={{ height: 5, border: "none" }}
          />
          <span className="min-w-8 text-end font-medium tabular-nums">
            {settings.quality}%
          </span>
        </div>
      </FieldRow>
    ) : (
      sources.hasBackground && (
        <FieldRow label="Background">
          <Label className="h-(--field-height) cursor-pointer ps-(--field-px) text-(length:--field-text) font-normal sm:text-(length:--field-text)">
            <Checkbox
              aria-label="Transparent background"
              checked={settings.transparent}
              onCheckedChange={(transparent: boolean) =>
                update({ transparent })
              }
            />
            Transparent
          </Label>
        </FieldRow>
      )
    )}
  </Section>
);

const inches = (n: number, dpi: string) => Number((n / Number(dpi)).toFixed(2));
export const AdvancedSettings = ({
  settings,
  update,
  size,
}: Props & { size?: Size }) => (
  <Section title="Advanced" defaultOpen={false}>
    <FieldRow label="Resolution">
      <div className="relative">
        <Input
          size="field"
          aria-label="Resolution"
          inputMode="numeric"
          className="pe-8"
          value={settings.dpi}
          aria-invalid={!validDpi(settings.dpi)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => update({ dpi: e.target.value })}
        />
        <span className="text-muted-foreground pointer-events-none absolute end-2 top-1/2 -translate-y-1/2">
          DPI
        </span>
      </div>
    </FieldRow>
    <Pick
      label="Resampling"
      value={settings.resampling}
      change={(resampling) => update({ resampling })}
      options={[
        { value: "auto", label: "Automatic" },
        { value: "smooth", label: "Smooth" },
        { value: "pixelated", label: "Nearest neighbor" },
      ]}
    />
    <Pick
      label="Color profile"
      value={settings.colorSpace}
      change={(colorSpace) => update({ colorSpace })}
      options={[
        { label: "sRGB", value: "srgb" },
        { label: "Display P3", value: "display-p3" },
      ]}
    />
    {size && validDpi(settings.dpi) && (
      <FieldRow label="Print size">
        <span className="px-(--field-px) leading-(--field-height) tabular-nums">
          {inches(size.width, settings.dpi)} ×{" "}
          {inches(size.height, settings.dpi)} in
        </span>
      </FieldRow>
    )}
  </Section>
);
