import { FieldRow } from "@/components/panels/properties/field-primitives";
import { Toggle, ToggleGroup } from "@/components/ui/toggle-group";

export const ExportChoice = <Value extends string>({
  label,
  options,
  value,
  change,
  disabled = false,
}: {
  label: string;
  options: readonly { label: string; value: Value }[];
  value: Value;
  change: (next: Value) => void;
  disabled?: boolean;
}) => (
  <FieldRow label={label}>
    <ToggleGroup
      aria-label={label}
      className="gap-0.5 rounded-(--field-radius) bg-(--control-surface) p-0.5"
      onValueChange={([next]) => {
        const option = options.find((item) => item.value === next);
        if (option) change(option.value);
      }}
      value={[value]}
      disabled={disabled}
    >
      {options.map((option) => (
        <Toggle
          key={option.value}
          size="field"
          className="text-muted-foreground data-pressed:bg-background data-pressed:text-foreground flex-1 data-pressed:shadow-xs"
          value={option.value}
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  </FieldRow>
);
