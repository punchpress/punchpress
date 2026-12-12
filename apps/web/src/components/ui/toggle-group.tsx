"use client";

import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { toggleVariants } from "./toggle";

function ToggleGroup({ className = "", ...props }: BaseToggleGroup.Props) {
  return (
    <BaseToggleGroup
      className={cn("flex items-center gap-1", className)}
      data-slot="toggle-group"
      {...props}
    />
  );
}

function Toggle({
  className = "",
  size,
  ...props
}: BaseToggle.Props & Pick<VariantProps<typeof toggleVariants>, "size">) {
  return (
    <BaseToggle
      className={cn(toggleVariants({ className, size }))}
      data-slot="toggle"
      {...props}
    />
  );
}

export { Toggle, ToggleGroup };
