"use client";

import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";

import { cn } from "@/lib/utils";

function IconSegmentedControl({
  className = "",
  variant = "filled",
  ...props
}: BaseToggleGroup.Props & { variant?: "filled" | "unframed" }) {
  return (
    <BaseToggleGroup
      className={cn(
        "grid gap-0.5 rounded-(--field-radius)",
        variant === "filled" && "bg-muted/55",
        className
      )}
      data-slot="icon-segmented-control"
      {...props}
    />
  );
}

// `field` follows the density tokens in global.css.
const ICON_SEGMENTED_CONTROL_ITEM_SIZE_CLASSES = {
  field:
    "h-(--field-segment-height) rounded-(--field-radius) [&_svg]:size-(--field-segment-icon)",
};

function IconSegmentedControlItem({
  className = "",
  size = "field",
  ...props
}: BaseToggle.Props & {
  size?: keyof typeof ICON_SEGMENTED_CONTROL_ITEM_SIZE_CLASSES;
}) {
  return (
    <BaseToggle
      className={cn(
        "inline-flex w-full cursor-pointer items-center justify-center border border-transparent p-0 text-foreground outline-none hover:bg-accent focus-visible:border-ring disabled:pointer-events-none disabled:opacity-64 data-pressed:bg-muted dark:data-pressed:bg-input/32 dark:hover:bg-input/64 [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        ICON_SEGMENTED_CONTROL_ITEM_SIZE_CLASSES[size],
        className
      )}
      data-slot="icon-segmented-control-item"
      {...props}
    />
  );
}

export { IconSegmentedControl, IconSegmentedControlItem };
