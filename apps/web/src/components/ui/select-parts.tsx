"use client";

import { Select as BaseSelectPrimitive } from "@base-ui/react/select";
import { cn } from "@/lib/utils";

export function SelectSeparator({
  className = "",
  ...props
}: BaseSelectPrimitive.Separator.Props) {
  return (
    <BaseSelectPrimitive.Separator
      className={cn("mx-2 my-1 h-px bg-border", className)}
      data-slot="select-separator"
      {...props}
    />
  );
}

export function SelectGroup(props: BaseSelectPrimitive.Group.Props) {
  return <BaseSelectPrimitive.Group data-slot="select-group" {...props} />;
}

export function SelectGroupLabel(props: BaseSelectPrimitive.GroupLabel.Props) {
  return (
    <BaseSelectPrimitive.GroupLabel
      className="px-2 py-1.5 font-medium text-muted-foreground text-xs"
      data-slot="select-group-label"
      {...props}
    />
  );
}

// WARNING: Choosing an item may never send the click a guard waits for. Without this timer the guard eats the user's next click (2026-10).
export const expireClickGuard = (guard: (event: MouseEvent) => void) => {
  window.setTimeout(() => {
    document.removeEventListener("click", guard, true);
  }, 120);
};
