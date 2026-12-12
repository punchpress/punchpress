"use client";

import { ScrollArea as BaseScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import type { Ref, UIEventHandler } from "react";

import { cn } from "@/lib/utils";

const ScrollAreaPrimitive = BaseScrollAreaPrimitive;

type ScrollAreaProps = BaseScrollAreaPrimitive.Root.Props & {
  onViewportScroll?: UIEventHandler<HTMLDivElement>;
  scrollFade?: boolean;
  scrollbarGutter?: boolean;
  viewportRef?: Ref<HTMLDivElement>;
};

function ScrollArea({
  className = "",
  children,
  onViewportScroll,
  scrollFade = false,
  scrollbarGutter = false,
  viewportRef,
  ...props
}: ScrollAreaProps) {
  return (
    <BaseScrollAreaPrimitive.Root
      className={cn("size-full min-h-0", className)}
      {...props}
    >
      <BaseScrollAreaPrimitive.Viewport
        className={cn(
          "h-full rounded-[inherit] outline-none transition-shadows focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background data-has-overflow-y:overscroll-y-contain data-has-overflow-x:overscroll-x-contain",
          scrollFade &&
            "mask-t-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-start)))] mask-b-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-end)))] mask-l-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-x-start)))] mask-r-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-x-end)))] [--fade-size:1.5rem]",
          scrollbarGutter &&
            "data-has-overflow-y:pe-2.5 data-has-overflow-x:pb-2.5"
        )}
        data-slot="scroll-area-viewport"
        onScroll={onViewportScroll}
        ref={viewportRef}
      >
        {children}
      </BaseScrollAreaPrimitive.Viewport>
      <ScrollBar orientation="vertical" />
      <ScrollBar orientation="horizontal" />
      <BaseScrollAreaPrimitive.Corner data-slot="scroll-area-corner" />
    </BaseScrollAreaPrimitive.Root>
  );
}

function ScrollBar({
  className = "",
  orientation = "vertical",
  ...props
}: BaseScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <BaseScrollAreaPrimitive.Scrollbar
      className={cn(
        "m-1 flex opacity-0 transition-opacity delay-300 data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:w-1.5 data-[orientation=horizontal]:flex-col data-hovering:opacity-100 data-scrolling:opacity-100 data-hovering:delay-0 data-scrolling:delay-0 data-hovering:duration-100 data-scrolling:duration-100",
        className
      )}
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      {...props}
    >
      <BaseScrollAreaPrimitive.Thumb
        className="relative flex-1 rounded-full bg-[var(--scrollbar-thumb)] data-hovering:bg-[var(--scrollbar-thumb-hover)]"
        data-slot="scroll-area-thumb"
      />
    </BaseScrollAreaPrimitive.Scrollbar>
  );
}

export { ScrollArea, ScrollAreaPrimitive, ScrollBar };
