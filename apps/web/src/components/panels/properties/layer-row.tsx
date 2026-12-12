import { useMemo, useState } from "react";
import { GripIcon, SettingsIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { FieldLabelsProvider } from "./field-layout";

const LayerRowRoot = ({
  children,
  className,
  ...props
}: React.ComponentProps<"div">) => {
  return (
    <div className={cn("grid gap-(--field-gap)", className)} {...props}>
      {children}
    </div>
  );
};

const LayerRowHeader = ({ children }: { children: React.ReactNode }) => {
  return <div className="flex min-w-0 items-center gap-1">{children}</div>;
};

const LayerRowDragHandle = (props: React.ComponentProps<"button">) => {
  return (
    <button
      className="text-foreground/40 flex w-(--field-handle-width) shrink-0 cursor-grab items-center justify-center"
      type="button"
      {...props}
    >
      <Icon icon={GripIcon} size={14} />
    </button>
  );
};

const LayerRowFields = ({ children }: { children?: React.ReactNode }) => {
  return children ? (
    <div className="grid gap-(--field-gap) ps-[calc(var(--field-handle-width)+var(--field-icon-button)+0.5rem)]">
      {children}
    </div>
  ) : null;
};

export const usePanelAnchor = () => {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const anchor = useMemo(() => {
    return trigger
      ? {
          getBoundingClientRect: () => {
            const row = trigger.getBoundingClientRect();
            const panel = trigger
              .closest("[data-properties-panel]")
              ?.getBoundingClientRect();

            return panel
              ? new DOMRect(panel.left, row.top, panel.width, row.height)
              : row;
          },
        }
      : undefined;
  }, [trigger]);
  return { anchor, setTrigger };
};
const LayerRowSettings = ({
  children,
  title,
  summary,
}: {
  summary?: React.ReactNode;
  children: React.ReactNode;
  title: string;
}) => {
  const { anchor, setTrigger } = usePanelAnchor();
  return (
    <Popover>
      <PopoverTrigger
        ref={setTrigger}
        render={
          <Button
            aria-label={`${title} settings`}
            className={
              summary
                ? "min-w-0 flex-1 justify-between gap-1 px-1 text-(length:--field-text)"
                : undefined
            }
            render={undefined}
            size={summary ? "field" : "icon-field"}
            variant="ghost"
          />
        }
      >
        {summary}
        <Icon icon={SettingsIcon} size={14} strokeWidth={1.8} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        alignOffset={0}
        anchor={anchor}
        className="max-h-(--available-height) w-64 overflow-y-auto [--field-label-width:56px]"
        side="left"
        sideOffset={8}
      >
        <FieldLabelsProvider labels="left">
          <div className="grid gap-(--field-gap)">
            <PopoverTitle className="mb-1">{title}</PopoverTitle>
            {children}
          </div>
        </FieldLabelsProvider>
      </PopoverContent>
    </Popover>
  );
};

export const LayerRow = {
  DragHandle: LayerRowDragHandle,
  Fields: LayerRowFields,
  Header: LayerRowHeader,
  Root: LayerRowRoot,
  Settings: LayerRowSettings,
};
