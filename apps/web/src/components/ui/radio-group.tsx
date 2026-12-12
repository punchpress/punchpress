"use client";

import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";

import { cn } from "@/lib/utils";

function RadioGroup({ className = "", ...props }) {
  return (
    <BaseRadioGroup
      className={cn("flex flex-col gap-1.5", className)}
      data-slot="radio-group"
      {...props}
    />
  );
}

function Radio({ className = "", ...props }: BaseRadio.Root.Props) {
  return (
    <BaseRadio.Root
      className={cn(
        "inline-flex size-3.5 shrink-0 items-center justify-center rounded-full border border-input bg-(--control-surface) outline-none focus-visible:ring-2 focus-visible:ring-ring data-checked:border-primary data-checked:bg-primary data-disabled:opacity-64",
        className
      )}
      data-slot="radio"
      {...props}
    >
      <BaseRadio.Indicator
        className="size-1.5 rounded-full bg-primary-foreground"
        data-slot="radio-indicator"
      />
    </BaseRadio.Root>
  );
}

export { Radio, RadioGroup };
