import { cva } from "class-variance-authority";

export const selectTriggerVariants = cva(
  "relative inline-flex w-full min-w-0 select-none items-center justify-between border border-[var(--control-border)] bg-[var(--control-surface)] text-left text-foreground outline-none pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 hover:border-[var(--control-border-hover)] hover:bg-[var(--control-surface-hover)] focus-visible:border-[var(--control-border-focus)] aria-invalid:border-destructive/36 focus-visible:aria-invalid:border-destructive data-disabled:pointer-events-none data-disabled:opacity-64 data-disabled:hover:border-[var(--control-border)] [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      size: "field",
    },
    variants: {
      size: {
        field:
          "text-(length:--field-text) h-(--field-height) gap-1 rounded-(--field-radius) px-(--field-px) [&_[data-slot=select-icon]_svg]:me-0 [&_[data-slot=select-icon]_svg]:size-3.5",
      },
    },
  }
);

export const selectTriggerIconClassName = "-me-1 size-4.5 opacity-80 sm:size-4";
