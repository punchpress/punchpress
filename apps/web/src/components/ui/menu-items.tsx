"use client";

import { Menu as BaseMenuPrimitive } from "@base-ui/react/menu";
import type { ComponentPropsWithoutRef } from "react";
import { CheckIcon } from "@/components/icons/editing";
import { renderMenuShortcut } from "@/components/ui/menu-shortcut";
import { cn } from "@/lib/utils";
import {
  menuCheckableItemClassName,
  menuGroupLabelClassName,
  menuIndicatorColumnsClassName,
  menuItemClassName,
  menuSeparatorClassName,
  menuShortcutClassName,
} from "./menu-styles";

export function MenuGroup(props: BaseMenuPrimitive.Group.Props) {
  return <BaseMenuPrimitive.Group data-slot="menu-group" {...props} />;
}

export function MenuItem({
  className = "",
  inset,
  variant = "default",
  ...props
}: BaseMenuPrimitive.Item.Props & {
  inset?: boolean;
  variant?: "default" | "destructive";
}) {
  return (
    <BaseMenuPrimitive.Item
      className={cn(menuItemClassName, className)}
      data-inset={inset}
      data-slot="menu-item"
      data-variant={variant}
      {...props}
    />
  );
}

export function MenuCheckboxItem({
  className = "",
  children,
  checked,
  variant = "default",
  ...props
}: BaseMenuPrimitive.CheckboxItem.Props & { variant?: "default" | "switch" }) {
  return (
    <BaseMenuPrimitive.CheckboxItem
      checked={checked}
      className={cn(
        menuCheckableItemClassName,
        variant === "switch"
          ? "grid-cols-[1fr_auto] gap-4 pe-(--menu-item-px)"
          : menuIndicatorColumnsClassName,
        className
      )}
      data-slot="menu-checkbox-item"
      {...props}
    >
      {variant === "switch" ? (
        <>
          <span className="col-start-1">{children}</span>
          <BaseMenuPrimitive.CheckboxItemIndicator
            className="inset-shadow-[0_1px_--theme(--color-black/4%)] inline-flex h-[calc(var(--thumb-size)+2px)] w-[calc(var(--thumb-size)*2-2px)] shrink-0 items-center rounded-full p-px outline-none transition-[background-color,box-shadow] duration-200 [--thumb-size:--spacing(3)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background data-checked:bg-primary data-unchecked:bg-input data-disabled:opacity-64"
            keepMounted
          >
            <span className="pointer-events-none block aspect-square h-full in-[[data-slot=menu-checkbox-item][data-checked]]:origin-[var(--thumb-size)_50%] origin-left in-[[data-slot=menu-checkbox-item][data-checked]]:translate-x-[calc(var(--thumb-size)-4px)] in-[[data-slot=menu-checkbox-item]:active]:not-data-disabled:scale-x-110 in-[[data-slot=menu-checkbox-item]:active]:rounded-[var(--thumb-size)/calc(var(--thumb-size)*1.10)] rounded-(--thumb-size) bg-background shadow-sm/5 will-change-transform [transition:translate_.15s,border-radius_.15s,scale_.1s_.1s,transform-origin_.15s]" />
          </BaseMenuPrimitive.CheckboxItemIndicator>
        </>
      ) : (
        <>
          <BaseMenuPrimitive.CheckboxItemIndicator className="col-start-1">
            <CheckIcon aria-hidden="true" />
          </BaseMenuPrimitive.CheckboxItemIndicator>
          <span className="col-start-2">{children}</span>
        </>
      )}
    </BaseMenuPrimitive.CheckboxItem>
  );
}

export function MenuRadioGroup(props: BaseMenuPrimitive.RadioGroup.Props) {
  return (
    <BaseMenuPrimitive.RadioGroup data-slot="menu-radio-group" {...props} />
  );
}

export function MenuRadioItem({
  className = "",
  children,
  value,
  ...props
}: BaseMenuPrimitive.RadioItem.Props) {
  return (
    <BaseMenuPrimitive.RadioItem
      className={cn(
        menuCheckableItemClassName,
        menuIndicatorColumnsClassName,
        className
      )}
      data-slot="menu-radio-item"
      value={value}
      {...props}
    >
      <BaseMenuPrimitive.RadioItemIndicator className="col-start-1">
        <CheckIcon aria-hidden="true" />
      </BaseMenuPrimitive.RadioItemIndicator>
      <span className="col-start-2">{children}</span>
    </BaseMenuPrimitive.RadioItem>
  );
}

export function MenuGroupLabel({
  className = "",
  inset,
  ...props
}: BaseMenuPrimitive.GroupLabel.Props & { inset?: boolean }) {
  return (
    <BaseMenuPrimitive.GroupLabel
      className={cn(menuGroupLabelClassName, className)}
      data-inset={inset}
      data-slot="menu-label"
      {...props}
    />
  );
}

export function MenuSeparator({
  className = "",
  ...props
}: BaseMenuPrimitive.Separator.Props) {
  return (
    <BaseMenuPrimitive.Separator
      className={cn(menuSeparatorClassName, className)}
      data-slot="menu-separator"
      {...props}
    />
  );
}

export function MenuShortcut({
  children,
  className = "",
  ...props
}: ComponentPropsWithoutRef<"kbd">) {
  return (
    <kbd
      className={cn(menuShortcutClassName, className)}
      data-slot="menu-shortcut"
      {...props}
    >
      {typeof children === "string" ? renderMenuShortcut(children) : children}
    </kbd>
  );
}
