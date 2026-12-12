"use client";

import { Dialog as BaseCommandDialogPrimitive } from "@base-ui/react/dialog";
import type { ComponentPropsWithoutRef } from "react";
import { SearchIcon } from "@/components/icons/navigation";

import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
} from "@/components/ui/autocomplete";
import { usePortalContainer } from "@/embed/container-context";
import { cn } from "@/lib/utils";

const CommandDialogPrimitive = BaseCommandDialogPrimitive;

export const CommandDialog = CommandDialogPrimitive.Root;
export const CommandDialogPortal = (
  props: BaseCommandDialogPrimitive.Portal.Props
) => (
  <CommandDialogPrimitive.Portal container={usePortalContainer()} {...props} />
);
export const CommandCreateHandle = CommandDialogPrimitive.createHandle;

export function CommandDialogTrigger(
  props: BaseCommandDialogPrimitive.Trigger.Props
) {
  return (
    <CommandDialogPrimitive.Trigger
      data-slot="command-dialog-trigger"
      {...props}
    />
  );
}

export function CommandDialogBackdrop({
  className = "",
  ...props
}: BaseCommandDialogPrimitive.Backdrop.Props) {
  return (
    <CommandDialogPrimitive.Backdrop
      className={cn(
        "fixed inset-0 z-50 bg-black/12 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 dark:bg-black/24",
        className
      )}
      data-slot="command-dialog-backdrop"
      {...props}
    />
  );
}

export function CommandDialogViewport({
  className = "",
  ...props
}: BaseCommandDialogPrimitive.Viewport.Props) {
  return (
    <CommandDialogPrimitive.Viewport
      className={cn(
        "pointer-events-none fixed inset-0 z-50 flex flex-col items-center px-4 py-[max(--spacing(4),4vh)] sm:py-[8vh]",
        className
      )}
      data-slot="command-dialog-viewport"
      {...props}
    />
  );
}

export function CommandDialogPopup({
  className = "",
  children,
  onBackdropPointerDown,
  portalProps,
  ...props
}: BaseCommandDialogPrimitive.Popup.Props & {
  onBackdropPointerDown?: BaseCommandDialogPrimitive.Backdrop.Props["onPointerDown"];
  portalProps?: BaseCommandDialogPrimitive.Portal.Props;
}) {
  return (
    <CommandDialogPortal {...portalProps}>
      <CommandDialogBackdrop onPointerDown={onBackdropPointerDown} />
      <CommandDialogViewport>
        <CommandDialogPrimitive.Popup
          className={cn(
            "pointer-events-auto",
            "relative row-start-2 flex max-h-[min(760px,calc(100vh-64px))] min-h-0 w-full min-w-0 max-w-2xl -translate-y-[calc(1.25rem*var(--nested-dialogs))] scale-[calc(1-0.1*var(--nested-dialogs))] flex-col rounded-(--dialog-radius) border bg-popover not-dark:bg-clip-padding text-popover-foreground opacity-[calc(1-0.1*var(--nested-dialogs))] shadow-lg/5 outline-none transition-[scale,opacity,translate] duration-200 ease-in-out will-change-transform before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--dialog-radius)-1px)] before:bg-muted/72 before:shadow-[0_1px_--theme(--color-black/4%)] data-nested:data-ending-style:translate-y-8 data-nested:data-starting-style:translate-y-8 data-nested-dialog-open:origin-top data-ending-style:scale-98 data-starting-style:scale-98 data-ending-style:opacity-0 data-starting-style:opacity-0 **:data-[slot=scroll-area-viewport]:data-has-overflow-y:pe-1 dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
            className
          )}
          data-slot="command-dialog-popup"
          {...props}
        >
          {children}
        </CommandDialogPrimitive.Popup>
      </CommandDialogViewport>
    </CommandDialogPortal>
  );
}

export function Command({
  autoHighlight = "always",
  keepHighlight = true,
  ...props
}: ComponentPropsWithoutRef<typeof Autocomplete>) {
  return (
    <Autocomplete
      autoHighlight={autoHighlight}
      inline
      keepHighlight={keepHighlight}
      open
      {...props}
    />
  );
}

export function CommandInput({
  className = "",
  placeholder,
  ...props
}: ComponentPropsWithoutRef<typeof AutocompleteInput>) {
  return (
    <div className="p-(--menu-pad)">
      <AutocompleteInput
        autoFocus
        className={cn(
          "border-transparent! bg-transparent! shadow-none before:hidden has-focus-visible:ring-0",
          className
        )}
        placeholder={placeholder}
        startAddon={<SearchIcon />}
        {...props}
      />
    </div>
  );
}

export function CommandList(
  props: ComponentPropsWithoutRef<typeof AutocompleteList>
) {
  return <AutocompleteList {...props} />;
}

export function CommandEmpty({
  className = "",
  ...props
}: ComponentPropsWithoutRef<typeof AutocompleteEmpty>) {
  return (
    <AutocompleteEmpty className={cn("not-empty:p-4", className)} {...props} />
  );
}

export function CommandPanel({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "relative z-10 min-h-0 flex-1 border-border border-t",
        className
      )}
      data-slot="command-panel"
      {...props}
    />
  );
}

export function CommandGroup(
  props: ComponentPropsWithoutRef<typeof AutocompleteGroup>
) {
  return <AutocompleteGroup {...props} />;
}

export function CommandGroupLabel(
  props: ComponentPropsWithoutRef<typeof AutocompleteGroupLabel>
) {
  return <AutocompleteGroupLabel {...props} />;
}

export function CommandCollection(
  props: ComponentPropsWithoutRef<typeof AutocompleteCollection>
) {
  return <AutocompleteCollection {...props} />;
}

export function CommandItem(
  props: ComponentPropsWithoutRef<typeof AutocompleteItem>
) {
  return <AutocompleteItem {...props} />;
}

export function CommandSeparator(
  props: ComponentPropsWithoutRef<typeof AutocompleteSeparator>
) {
  return <AutocompleteSeparator {...props} />;
}

export function CommandShortcut({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"span">) {
  return (
    <span
      className={cn(
        "text-(length:--chrome-text-sm) ms-auto text-muted-foreground",
        className
      )}
      data-slot="command-shortcut"
      {...props}
    />
  );
}

export function CommandFooter({
  className = "",
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "text-(length:--chrome-text-sm) relative z-10 flex min-h-9 items-center justify-between gap-3 border-border border-t px-3 text-muted-foreground",
        className
      )}
      data-slot="command-footer"
      {...props}
    />
  );
}

export { CommandDialogPrimitive };
