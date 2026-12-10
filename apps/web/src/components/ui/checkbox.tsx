"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";

function Checkbox({ className, ...props }) {
  return (
    <BaseCheckbox.Root
      className={cn(
        "inline-flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border border-input bg-(--control-surface) text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring data-checked:border-primary data-checked:bg-primary data-disabled:opacity-64",
        className
      )}
      data-slot="checkbox"
      {...props}
    >
      <BaseCheckbox.Indicator data-slot="checkbox-indicator">
        <CheckIcon className="size-3" strokeWidth={3} />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

export { Checkbox };
