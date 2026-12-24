import { ToggleGroup, Toggle } from "@/components/ui/toggle-group";

export const Segments = <Value extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: Record<Value, string>;
  value: Value;
  onChange: (next: Value) => void;
}) => (
  <ToggleGroup
    aria-label={label}
    className="grid auto-cols-fr grid-flow-col gap-0.5 rounded-(--field-radius) bg-(--control-surface) p-0.5"
    onValueChange={([next]) => {
      if (next && next in choices) onChange(next as Value);
    }}
    value={[value]}
  >
    {Object.entries<string>(choices).map(([key, title]) => (
      <Toggle
        className="text-muted-foreground data-pressed:bg-popover data-pressed:text-foreground data-pressed:shadow-sm"
        key={key}
        size="field"
        value={key}
      >
        {title}
      </Toggle>
    ))}
  </ToggleGroup>
);
