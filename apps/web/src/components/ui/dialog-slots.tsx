"use client";

import { Dialog as BaseDialogPrimitive } from "@base-ui/react/dialog";
import type { ComponentPropsWithoutRef } from "react";
import { Button } from "@/components/ui/button";
import type {
  DialogFooterProps,
  DialogPanelProps,
  DialogPromptActionsProps,
} from "@/components/ui/dialog-types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export function DialogHeader({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 p-(--dialog-pad) in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pb-[calc(var(--dialog-pad)/2)]",
        className
      )}
      data-slot="dialog-header"
      {...props}
    />
  );
}

export function DialogFooter({
  className = "",
  variant = "default",
  ...props
}: DialogFooterProps) {
  return (
    <div
      className={cn(
        "flex flex-col-reverse gap-2 px-(--dialog-pad) sm:flex-row sm:justify-end sm:rounded-b-[calc(var(--dialog-radius)-1px)]",
        variant === "default" &&
          "border-t bg-muted/72 py-[calc(var(--dialog-pad)*0.75)]",
        variant === "bare" &&
          "in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pt-[calc(var(--dialog-pad)/2)] pt-(--dialog-pad) pb-(--dialog-pad)",
        className
      )}
      data-slot="dialog-footer"
      {...props}
    />
  );
}

export function DialogPromptActions({
  onCancel,
  disabled = false,
  children = null,
}: DialogPromptActionsProps) {
  return (
    <DialogFooter className="flex-row flex-wrap justify-end" variant="bare">
      {children}
      <Button onClick={onCancel} type="button" variant="outline">
        Cancel
      </Button>
      <Button disabled={disabled} type="submit">
        OK
      </Button>
    </DialogFooter>
  );
}

export function DialogTitle({
  className = "",
  ...props
}: BaseDialogPrimitive.Title.Props) {
  return (
    <BaseDialogPrimitive.Title
      className={cn(
        "text-(length:--dialog-title-text) font-heading font-semibold leading-snug",
        className
      )}
      data-slot="dialog-title"
      {...props}
    />
  );
}

export function DialogDescription({
  className = "",
  ...props
}: BaseDialogPrimitive.Description.Props) {
  return (
    <BaseDialogPrimitive.Description
      className={cn(
        "text-(length:--chrome-text) text-muted-foreground leading-normal",
        className
      )}
      data-slot="dialog-description"
      {...props}
    />
  );
}

export function DialogPanel({
  className = "",
  scrollFade = true,
  ...props
}: DialogPanelProps) {
  return (
    <ScrollArea scrollFade={scrollFade}>
      <div
        className={cn(
          "p-(--dialog-pad) in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-1 in-[[data-slot=dialog-popup]:has([data-slot=dialog-footer]:not(.border-t))]:pb-1",
          className
        )}
        data-slot="dialog-panel"
        {...props}
      />
    </ScrollArea>
  );
}
