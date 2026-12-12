import { cn } from "@/lib/utils";

export const menuPopupClassName =
  "relative flex not-[class*='w-']:min-w-(--menu-min-width) origin-(--transform-origin) rounded-(--menu-radius) border bg-popover not-dark:bg-clip-padding shadow-lg/5 outline-none before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--menu-radius)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] focus:outline-none dark:before:shadow-[0_-1px_--theme(--color-white/6%)]";

export const menuViewportClassName =
  "max-h-(--available-height) w-full overflow-y-auto p-(--menu-pad)";

const menuRowClassName =
  "text-(length:--chrome-text) min-h-(--menu-item-height) cursor-default select-none items-center gap-2 rounded-(--chrome-radius) py-0.5 text-foreground outline-none data-disabled:pointer-events-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-64";

const menuInsetClassName =
  "data-inset:ps-[calc(var(--menu-item-px)+var(--chrome-icon)+--spacing(2))]";

export const menuItemClassName = cn(
  menuRowClassName,
  menuInsetClassName,
  "flex px-(--menu-item-px) data-[variant=destructive]:data-highlighted:bg-destructive/10 data-[variant=destructive]:data-highlighted:text-destructive-foreground data-[variant=destructive]:text-destructive-foreground [&>svg:not([class*='opacity-'])]:opacity-80 [&>svg:not([class*='size-'])]:size-(--chrome-icon) [&>svg]:pointer-events-none [&>svg]:shrink-0"
);

export const menuSubTriggerClassName = cn(
  menuItemClassName,
  "data-popup-open:bg-accent data-popup-open:text-accent-foreground"
);

export const menuCheckableItemClassName = cn(
  menuRowClassName,
  "grid in-data-[side=none]:min-w-[calc(var(--anchor-width)+1.25rem)] ps-(--menu-item-px) [&_svg:not([class*='size-'])]:size-(--chrome-icon) [&_svg]:pointer-events-none [&_svg]:shrink-0"
);

export const menuIndicatorColumnsClassName =
  "grid-cols-[var(--chrome-icon)_1fr] pe-[calc(var(--menu-item-px)*2)]";

export const menuGroupLabelClassName = cn(
  menuInsetClassName,
  "text-(length:--section-title-text) flex h-(--menu-item-height) items-center px-(--menu-item-px) font-semibold text-(--section-title-color) tracking-(--section-title-tracking) [text-transform:var(--section-title-case)]"
);

export const menuSeparatorClassName =
  "mx-(--menu-item-px) my-(--menu-pad) h-px bg-border";

export const menuShortcutClassName =
  "text-(length:--chrome-text-sm) ms-auto inline-flex items-center gap-0.5 ps-4 text-muted-foreground leading-none";
