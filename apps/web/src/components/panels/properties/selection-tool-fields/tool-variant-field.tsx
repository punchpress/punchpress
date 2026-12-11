import type { Glyph } from "@/components/icons/icon";
import { Icon } from "@/components/icons/icon";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";

import { FieldRow } from "../field-primitives";

interface ToolVariant {
  icon: Glyph;
  key: string;
  label: string;
  shortcut: string;
}

// The tool family's variants as icon buttons, the same set the rail offers.
export const ToolVariantField = ({
  onChange,
  value,
  variants,
}: {
  onChange: (key: string) => void;
  value: string;
  variants: readonly ToolVariant[];
}) => (
  <FieldRow label="Tool">
    <IconSegmentedControl
      className={variants.length === 3 ? "grid-cols-3" : "grid-cols-2"}
      onValueChange={(values) => {
        if (values[0]) {
          onChange(values[0]);
        }
      }}
      value={[value]}
    >
      {variants.map((variant) => (
        <IconSegmentedControlItem
          aria-label={variant.label}
          key={variant.key}
          size="field"
          title={`${variant.label} (${variant.shortcut})`}
          value={variant.key}
        >
          <Icon icon={variant.icon} />
        </IconSegmentedControlItem>
      ))}
    </IconSegmentedControl>
  </FieldRow>
);
