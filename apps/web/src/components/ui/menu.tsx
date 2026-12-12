"use client";

import { Menu as BaseMenuPrimitive } from "@base-ui/react/menu";
import { ChevronRightIcon } from "@/components/icons/navigation";
import { renderMenuShortcut } from "@/components/ui/menu-shortcut";
import { usePortalContainer } from "@/embed/container-context";
import { cn } from "@/lib/utils";
import {
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
} from "./menu-items";
import {
  menuCheckableItemClassName,
  menuIndicatorColumnsClassName,
  menuItemClassName,
  menuPopupClassName,
  menuSeparatorClassName,
  menuShortcutClassName,
  menuSubTriggerClassName,
  menuViewportClassName,
} from "./menu-styles";

const MenuPrimitive = BaseMenuPrimitive;
const MenuCreateHandle = BaseMenuPrimitive.createHandle;
const Menu = BaseMenuPrimitive.Root;

const MenuPortal = (props: BaseMenuPrimitive.Portal.Props) => (
  <BaseMenuPrimitive.Portal container={usePortalContainer()} {...props} />
);

function MenuTrigger({
  className = "",
  children = null,
  ...props
}: BaseMenuPrimitive.Trigger.Props) {
  return (
    <BaseMenuPrimitive.Trigger
      className={className}
      data-slot="menu-trigger"
      {...props}
    >
      {children}
    </BaseMenuPrimitive.Trigger>
  );
}

type MenuPopupProps = BaseMenuPrimitive.Popup.Props &
  Pick<
    BaseMenuPrimitive.Positioner.Props,
    "align" | "alignOffset" | "anchor" | "side" | "sideOffset"
  >;

function MenuPopup({
  children,
  className = "",
  sideOffset = 4,
  align = "center",
  alignOffset,
  side = "bottom",
  anchor,
  ...props
}: MenuPopupProps) {
  return (
    <BaseMenuPrimitive.Portal container={usePortalContainer()}>
      <BaseMenuPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="z-50"
        data-slot="menu-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <BaseMenuPrimitive.Popup
          className={cn(menuPopupClassName, className)}
          data-slot="menu-popup"
          {...props}
        >
          <div className={menuViewportClassName}>{children}</div>
        </BaseMenuPrimitive.Popup>
      </BaseMenuPrimitive.Positioner>
    </BaseMenuPrimitive.Portal>
  );
}

function MenuSub(props: BaseMenuPrimitive.SubmenuRoot.Props) {
  return <BaseMenuPrimitive.SubmenuRoot data-slot="menu-sub" {...props} />;
}

function MenuSubTrigger({
  className = "",
  inset,
  children,
  ...props
}: BaseMenuPrimitive.SubmenuTrigger.Props & { inset?: boolean }) {
  return (
    <BaseMenuPrimitive.SubmenuTrigger
      className={cn(menuSubTriggerClassName, className)}
      data-inset={inset}
      data-slot="menu-sub-trigger"
      {...props}
    >
      {children}
      <ChevronRightIcon className="ms-auto" />
    </BaseMenuPrimitive.SubmenuTrigger>
  );
}

function MenuSubPopup({
  children,
  className = "",
  sideOffset = 0,
  alignOffset,
  align = "start",
  ...props
}: MenuPopupProps) {
  const defaultAlignOffset = align === "center" ? undefined : -5;

  return (
    <MenuPopup
      align={align}
      alignOffset={alignOffset ?? defaultAlignOffset}
      className={className}
      data-slot="menu-sub-content"
      side="inline-end"
      sideOffset={sideOffset}
      {...props}
    >
      {children}
    </MenuPopup>
  );
}

export {
  MenuCreateHandle,
  MenuCreateHandle as DropdownMenuCreateHandle,
  Menu,
  Menu as DropdownMenu,
  MenuPortal,
  MenuPortal as DropdownMenuPortal,
  MenuTrigger,
  MenuTrigger as DropdownMenuTrigger,
  MenuPopup,
  MenuPopup as DropdownMenuContent,
  MenuGroup,
  MenuGroup as DropdownMenuGroup,
  MenuItem,
  MenuItem as DropdownMenuItem,
  MenuCheckboxItem,
  MenuCheckboxItem as DropdownMenuCheckboxItem,
  MenuRadioGroup,
  MenuRadioGroup as DropdownMenuRadioGroup,
  MenuRadioItem,
  MenuRadioItem as DropdownMenuRadioItem,
  MenuGroupLabel,
  MenuGroupLabel as DropdownMenuLabel,
  MenuSeparator,
  MenuSeparator as DropdownMenuSeparator,
  MenuShortcut,
  MenuShortcut as DropdownMenuShortcut,
  MenuSub,
  MenuSub as DropdownMenuSub,
  MenuSubTrigger,
  MenuSubTrigger as DropdownMenuSubTrigger,
  MenuSubPopup,
  MenuSubPopup as DropdownMenuSubContent,
  MenuPrimitive,
  menuIndicatorColumnsClassName,
  menuCheckableItemClassName,
  menuItemClassName,
  menuPopupClassName,
  menuSeparatorClassName,
  menuShortcutClassName,
  menuSubTriggerClassName,
  menuViewportClassName,
  renderMenuShortcut,
};
