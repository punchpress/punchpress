"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { CheckIcon, MinusIcon } from "@/components/icons/editing";

import { cn } from "@/lib/utils";

function Checkbox({ className = "", ...props }) {
  return (
    <BaseCheckbox.Root
      className={cn(
        "inline-flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border border-input bg-(--control-surface) text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring data-checked:border-primary data-indeterminate:border-primary data-checked:bg-primary data-indeterminate:bg-primary data-disabled:opacity-64",
        className
      )}
      data-slot="checkbox"
      {...props}
    >
      <BaseCheckbox.Indicator
        className="group/indicator"
        data-slot="checkbox-indicator"
      >
        <CheckIcon
          className="size-3 group-data-indeterminate/indicator:hidden"
          strokeWidth={3}
        />
        <MinusIcon
          className="hidden size-3 group-data-indeterminate/indicator:block"
          strokeWidth={3}
        />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

export { Checkbox };
