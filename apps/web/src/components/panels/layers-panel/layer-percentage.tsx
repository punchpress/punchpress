import { LayerOpacityIcon } from "@/components/icons/layers";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";

export const LayerPercentage = ({
  label,
  ariaLabel,
  compact = false,
  disabled = false,
  value,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  compact?: boolean;
  disabled?: boolean;
  value: number;
  onChange: (value: number) => void;
}) => {
  const history = usePropertyScrubHistory(`edit ${label.toLowerCase()}`);
  return (
    <div className="text-foreground/70 relative flex min-w-0 flex-1 items-center gap-2 text-(length:--chrome-text-sm)">
      {compact ? null : label}
      <ScrubSlider
        disabled={disabled}
        size="field"
        className={
          compact ? "h-7 ps-6 pe-2 text-(length:--chrome-text)" : "h-6"
        }
        ariaLabel={ariaLabel}
        value={Math.round(value * 100)}
        formatValue={(percent) => `${Math.round(percent)}%`}
        min={0}
        max={100}
        onValueChange={(percent) => onChange(percent / 100)}
        {...history}
      />
      {compact && (
        <LayerOpacityIcon
          className="pointer-events-none absolute start-1.5 size-3.5"
          strokeWidth={1.7}
        />
      )}
    </div>
  );
};
