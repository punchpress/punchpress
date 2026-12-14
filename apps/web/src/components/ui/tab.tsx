import { createContext, type ReactNode, useContext } from "react";
import { CloseIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const revealActiveTab = (tab: HTMLDivElement | null) => {
  const strip = tab?.parentElement;
  if (!tab || !strip) return;
  const observer = new ResizeObserver(() => {
    if (strip.scrollWidth > strip.clientWidth) {
      tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });
  observer.observe(strip);
  observer.observe(tab);
  return () => observer.disconnect();
};

interface TabState {
  active: boolean;
  dirty: boolean;
}

const TabContext = createContext<TabState>({ active: false, dirty: false });

export const Tab = ({
  active = false,
  children,
  dirty = false,
}: {
  active?: boolean;
  children: ReactNode;
  dirty?: boolean;
}) => {
  return (
    <TabContext.Provider value={{ active, dirty }}>
      <div
        ref={active ? revealActiveTab : undefined}
        className={cn(
          "no-drag group relative flex shrink-0 text-(length:--chrome-text)",
          !active && "tab-preview"
        )}
        data-active={active || undefined}
        data-dirty={dirty || undefined}
        data-slot="tab"
      >
        {children}
      </div>
    </TabContext.Provider>
  );
};

export const TabTrigger = ({
  children,
  label,
  onSelect,
}: {
  children: ReactNode;
  label: string;
  onSelect: () => void;
}) => {
  const { active } = useContext(TabContext);
  return (
    <Tooltip disabled={active}>
      <TooltipTrigger
        data-slot="tab-trigger"
        delay={350}
        render={
          <button
            aria-current={active ? "page" : undefined}
            aria-label={label}
            className="focus-visible:ring-ring flex h-full w-full min-w-0 items-center overflow-hidden rounded-[inherit] p-[3px] outline-none focus-visible:ring-2 focus-visible:ring-inset"
            onClick={onSelect}
            title={active ? label : undefined}
            type="button"
          >
            {children}
            <span
              className="truncate font-medium"
              data-slot="tab-title"
              aria-hidden="true"
            >
              {label}
            </span>
          </button>
        }
      />
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
};

export const TabClose = ({
  label,
  onClose,
}: {
  label: string;
  onClose: () => void;
}) => {
  const { active, dirty } = useContext(TabContext);
  const closeAlwaysVisible = active && !dirty;

  return (
    <span
      className="absolute inset-y-0 right-(--tab-px) grid w-(--tab-slot) place-items-center"
      data-slot="tab-status"
    >
      <Button
        aria-label={label}
        className={cn(
          "peer col-start-1 row-start-1 size-(--tab-slot) text-(--tab-fg) hover:bg-(--tab-bg-hover) hover:text-(--tab-fg-active)",
          closeAlwaysVisible
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
        )}
        data-slot="tab-close"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        size="icon-field"
        variant="ghost"
      >
        <CloseIcon />
      </Button>
      {dirty ? (
        <span
          className={cn(
            "pointer-events-none col-start-1 row-start-1 size-(--tab-dirty-dot) rounded-full group-hover:opacity-0 peer-focus-visible:opacity-0 pointer-coarse:opacity-0",
            active ? "bg-(--tab-dirty-active)" : "bg-(--tab-dirty)"
          )}
          data-slot="tab-dirty-dot"
        />
      ) : null}
    </span>
  );
};
