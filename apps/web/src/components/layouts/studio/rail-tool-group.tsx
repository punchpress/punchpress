import { useCallback, useRef, useState } from "react";
import type { Glyph } from "@/components/icons/icon";
import { Icon } from "@/components/icons/icon";
import { Menu, MenuItem, MenuPopup, MenuShortcut } from "@/components/ui/menu";
import { Toggle } from "@/components/ui/toggle";
import { feedback } from "@/sound/interface-audio";

export interface RailToolItem {
  activate: () => void;
  icon: Glyph;
  isActive: boolean;
  key: string;
  label: string;
  shortcut: string;
}

// One rail button for a family of tools. It shows the family's active (or
// last used) tool; a click picks it, and hovering opens the rest of the
// family as a sub-menu above the dock.
export const RailToolGroup = ({ items }: { items: RailToolItem[] }) => {
  const [open, setOpen] = useState(false);
  const [lastKey, setLastKey] = useState(items[0]?.key);
  const closeTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const held = useRef(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const activeItem = items.find((item) => item.isActive);
  const shownItem =
    activeItem ?? items.find((item) => item.key === lastKey) ?? items[0];
  const hasFamily = items.length > 1;

  const toggleRef = useCallback((node: HTMLButtonElement | null) => {
    anchorRef.current = node;
    return () => {
      anchorRef.current = null;
      clearTimeout(closeTimeout.current);
    };
  }, []);
  const keepOpen = () => {
    if (closeTimeout.current !== undefined) {
      clearTimeout(closeTimeout.current);
      closeTimeout.current = undefined;
    }

    if (hasFamily) {
      setOpen(true);
    }
  };

  const hover = () => {
    clearTimeout(closeTimeout.current);
    if (hasFamily) {
      closeTimeout.current = setTimeout(keepOpen, 280);
    }
  };
  const closeSoon = () => {
    clearTimeout(closeTimeout.current);
    closeTimeout.current = setTimeout(() => setOpen(false), 160);
  };

  const pick = (item: RailToolItem) => {
    setLastKey(item.key);
    item.activate();
    if (!item.isActive) {
      feedback("click");
    }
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
        aria-expanded={hasFamily ? open : undefined}
        aria-haspopup={hasFamily ? "menu" : undefined}
        aria-label={`${shownItem.label} (${shownItem.shortcut})`}
        data-tool={shownItem.key}
        onContextMenu={(event) => {
          if (hasFamily) {
            event.preventDefault();
            keepOpen();
          }
        }}
        onKeyDown={(event) => {
          if (hasFamily && event.key === "ArrowUp") {
            event.preventDefault();
            keepOpen();
          }
        }}
        onMouseEnter={hover}
        onMouseLeave={closeSoon}
        onPointerCancel={() => clearTimeout(closeTimeout.current)}
        onPointerDown={(event) => {
          held.current = false;
          if (hasFamily && event.button === 0) {
            clearTimeout(closeTimeout.current);
            closeTimeout.current = setTimeout(() => {
              held.current = true;
              keepOpen();
            }, 320);
          }
        }}
        onPointerUp={() => clearTimeout(closeTimeout.current)}
        onPressedChange={() => {
          if (!held.current) {
            pick(shownItem);
            setOpen(false);
          }
          held.current = false;
        }}
        pressed={Boolean(activeItem)}
        ref={toggleRef}
        size="icon-toolbar"
        title={`${shownItem.label} (${shownItem.shortcut})`}
        variant="accent"
      >
        <Icon icon={shownItem.icon} strokeWidth={1.9} />
        {hasFamily ? <FamilyMark /> : null}
      </Toggle>

      {hasFamily ? (
        <MenuPopup
          align="center"
          anchor={anchorRef}
          onMouseEnter={keepOpen}
          onMouseLeave={closeSoon}
          side="top"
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
              <Icon icon={item.icon} strokeWidth={1.9} />
              {item.label}
              <MenuShortcut>{item.shortcut}</MenuShortcut>
            </MenuItem>
          ))}
        </MenuPopup>
      ) : null}
    </Menu>
  );
};

const FamilyMark = () => (
  <svg
    aria-hidden="true"
    className="absolute right-[6px] bottom-[5px] size-[6px] opacity-55"
    fill="currentColor"
    viewBox="0 0 6 6"
  >
    <path
      d="M1 5 5 1v4Z"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.3"
    />
  </svg>
);
