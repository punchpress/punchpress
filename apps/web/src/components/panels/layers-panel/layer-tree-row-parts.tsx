import {
  ChevronDownIcon as ChevronDown,
  ChevronRightIcon as ChevronRight,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LayerRowState = "hovered" | "idle" | "selected";

const LayerTreeRowRoot = ({
  className,
  depth = 0,
  muted = false,
  state = "idle",
  style,
  ...props
}: React.ComponentProps<"div"> & {
  depth?: number;
  muted?: boolean;
  state?: LayerRowState;
}) => {
  return (
    <div
      className={cn(
        "group/layer-row relative box-border flex h-(--layer-row-height) min-w-0 items-center gap-1 rounded-[6px] pe-1 text-(length:--chrome-text)",
        depth > 0 &&
          "before:bg-foreground/14 before:pointer-events-none before:absolute before:inset-y-0 before:start-[calc(var(--layer-indent)/-2)] before:w-px",
        state === "selected" &&
          "bg-(--pane-selected) text-(--pane-selected-foreground) hover:bg-(--pane-selected-hover)",
        state === "hovered" && "bg-(--pane-hover)",
        className
      )}
      data-layer-depth={depth}
      data-muted={muted ? "" : undefined}
      data-selected={state === "selected" ? "" : undefined}
      style={{
        marginInlineStart: depth
          ? `calc(var(--field-gap) + ${depth} * var(--layer-indent))`
          : undefined,
        paddingInlineStart: depth ? 0 : "var(--field-gap)",
        ...style,
      }}
      {...props}
    />
  );
};

const LayerTreeRowDisclosure = ({
  expanded,
  ...props
}: React.ComponentProps<"button"> & { expanded: boolean }) => {
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <button
      aria-label={expanded ? "Collapse container" : "Expand container"}
      className="text-muted-foreground inline-flex h-full w-(--layer-indent) shrink-0 items-center justify-center outline-none"
      type="button"
      {...props}
    >
      <Chevron className="size-3" strokeWidth={2} />
    </button>
  );
};

const LayerTreeRowSpacer = ({ className }: { className?: string }) => {
  return (
    <span
      aria-hidden="true"
      className={cn("w-(--layer-indent) shrink-0", className)}
    />
  );
};

const LayerTreeRowIcon = ({
  className,
  ...props
}: React.ComponentProps<"span">) => {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "text-foreground/58 group-data-muted/layer-row:text-foreground/34 inline-flex size-(--layer-icon) shrink-0 items-center justify-center",
        className
      )}
      {...props}
    />
  );
};

const LayerTreeRowLabel = ({
  className,
  ...props
}: React.ComponentProps<"span">) => {
  return (
    <span
      className={cn(
        "group-data-muted/layer-row:text-foreground/55 min-w-0 truncate font-[450] whitespace-nowrap group-data-selected/layer-row:font-semibold",
        className
      )}
      {...props}
    />
  );
};

const LayerTreeRowAction = ({
  className,
  pinned = false,
  ...props
}: React.ComponentProps<typeof Button> & { pinned?: boolean }) => {
  return (
    <Button
      className={cn(
        "text-foreground/55 hover:text-foreground ms-auto [&_svg]:size-4",
        pinned &&
          "hover:bg-transparent data-pressed:bg-transparent hover:[&_svg]:stroke-[2.25]",
        !pinned &&
          "opacity-0 group-hover/layer-row:opacity-100 focus-visible:opacity-100",
        className
      )}
      size="icon-field"
      tabIndex={-1}
      type="button"
      variant="ghost"
      {...props}
    />
  );
};

export const LayerTreeRowParts = {
  Action: LayerTreeRowAction,
  Disclosure: LayerTreeRowDisclosure,
  Icon: LayerTreeRowIcon,
  Label: LayerTreeRowLabel,
  Root: LayerTreeRowRoot,
  Spacer: LayerTreeRowSpacer,
};
