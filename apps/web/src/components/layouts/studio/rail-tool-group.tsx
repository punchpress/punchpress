import { useRef, useState } from "react";
import { Menu, MenuItem, MenuPopup, MenuShortcut } from "@/components/ui/menu";
import { Toggle } from "@/components/ui/toggle";
import { ToolIcon } from "../../canvas/canvas-tools";

export interface RailToolItem {
  activate: () => void;
  icon: unknown;
  isActive: boolean;
  key: string;
  label: string;
  shortcut: string;
}

// One rail button for a family of tools. It shows the family's active (or
// last used) tool; a click picks it, and hovering opens the rest of the
// family as a sub-menu beside the rail.
export const RailToolGroup = ({ items }: { items: RailToolItem[] }) => {
  const [open, setOpen] = useState(false);
  const [lastKey, setLastKey] = useState(items[0]?.key);
  const closeTimeout = useRef<ReturnType<typeof setTimeout>>(null);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const activeItem = items.find((item) => item.isActive);
  const shownItem =
    activeItem ?? items.find((item) => item.key === lastKey) ?? items[0];
  const hasFamily = items.length > 1;

  const keepOpen = () => {
    if (closeTimeout.current) {
      clearTimeout(closeTimeout.current);
      closeTimeout.current = null;
    }

    if (hasFamily) {
      setOpen(true);
    }
  };

  const closeSoon = () => {
    closeTimeout.current = setTimeout(() => setOpen(false), 160);
  };

  const pick = (item: RailToolItem) => {
    setLastKey(item.key);
    item.activate();
  };

  return (
    <Menu
      modal={false}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setOpen(false);
        }
      }}
      open={open}
    >
      <Toggle
        aria-label={`${shownItem.label} (${shownItem.shortcut})`}
        onMouseEnter={keepOpen}
        onMouseLeave={closeSoon}
        onPressedChange={() => pick(shownItem)}
        pressed={Boolean(activeItem)}
        ref={anchorRef}
        size="icon-toolbar"
        title={`${shownItem.label} (${shownItem.shortcut})`}
        variant="accent"
      >
        <ToolIcon icon={shownItem.icon} strokeWidth={1.6} />
        {hasFamily ? <FamilyMark /> : null}
      </Toggle>

      {hasFamily ? (
        <MenuPopup
          align="center"
          anchor={anchorRef}
          onMouseEnter={keepOpen}
          onMouseLeave={closeSoon}
          side="right"
          sideOffset={8}
        >
          {items.map((item) => (
            <MenuItem
              data-active={item.isActive ? "true" : undefined}
              key={item.key}
              onClick={() => {
                pick(item);
                setOpen(false);
              }}
            >
              <ToolIcon icon={item.icon} strokeWidth={1.6} />
              {item.label}
              <MenuShortcut>{item.shortcut}</MenuShortcut>
            </MenuItem>
          ))}
        </MenuPopup>
      ) : null}
    </Menu>
  );
};

// A small corner dot telling the button hides more tools.
const FamilyMark = () => {
  return (
    <span
      aria-hidden="true"
      className="absolute right-0.5 bottom-0.5 size-[3px] rounded-full bg-current opacity-60"
    />
  );
};
