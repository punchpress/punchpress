"use client";

import { Popover as BasePopoverPrimitive } from "@base-ui/react/popover";
import { usePortalContainer } from "@/embed/container-context";
import { cn } from "@/lib/utils";

const Popover = BasePopoverPrimitive.Root;
const PopoverTrigger = BasePopoverPrimitive.Trigger;
const PopoverArrow = BasePopoverPrimitive.Arrow;

type PopoverContentProps = BasePopoverPrimitive.Popup.Props &
  Pick<
    BasePopoverPrimitive.Positioner.Props,
    "align" | "alignOffset" | "anchor" | "side" | "sideOffset"
  > & {
    variant?: "default" | "flush";
  };

function PopoverContent({
  align = "center",
  alignOffset,
  anchor,
  children,
  className = "",
  side = "bottom",
  sideOffset = 4,
  // `flush` drops the padding for popups with edge-to-edge sections.
  variant = "default",
  ...props
}: PopoverContentProps) {
  return (
    <BasePopoverPrimitive.Portal container={usePortalContainer()}>
      <BasePopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="z-50"
        data-slot="popover-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <BasePopoverPrimitive.Popup
          className={cn(
            "text-(length:--chrome-text) relative origin-(--transform-origin) rounded-(--surface-radius) border bg-popover not-dark:bg-clip-padding p-(--popover-pad) text-popover-foreground shadow-lg/5 outline-none before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--surface-radius)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
            variant === "flush" && "p-0",
            className
          )}
          data-slot="popover-popup"
          {...props}
        >
          {children}
        </BasePopoverPrimitive.Popup>
      </BasePopoverPrimitive.Positioner>
    </BasePopoverPrimitive.Portal>
  );
}

function PopoverTitle({
  className = "",
  ...props
}: BasePopoverPrimitive.Title.Props) {
  return (
    <BasePopoverPrimitive.Title
      className={cn(
        "text-(length:--section-title-text) font-semibold text-(--section-title-color) tracking-(--section-title-tracking) [text-transform:var(--section-title-case)]",
        className
      )}
      data-slot="popover-title"
      {...props}
    />
  );
}

export { Popover, PopoverArrow, PopoverContent, PopoverTitle, PopoverTrigger };
