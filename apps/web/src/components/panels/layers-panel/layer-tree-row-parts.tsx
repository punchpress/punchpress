import {
  ChevronDownIcon as ChevronDown,
  ChevronRightIcon as ChevronRight,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LayerRowState = "hovered" | "idle" | "selected";

const LayerTreeRowRoot = ({
  className,
  branches = "",
  children,
  muted = false,
  state = "idle",
  ...props
}: React.ComponentProps<"div"> & {
  branches?: string;
  muted?: boolean;
  state?: LayerRowState;
}) => {
  return (
    <div
      className={cn(
        "group/layer-row has-[:focus-visible]:ring-ring relative box-border flex h-(--layer-row-height) min-w-0 items-center gap-0 rounded-(--chrome-radius) px-1 text-(length:--chrome-text) has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-inset",
        state === "selected" &&
          "bg-(--layer-selected) text-(--pane-selected-foreground) hover:bg-(--layer-selected-hover)",
        state === "hovered" && "bg-(--pane-hover)",
        className
      )}
      data-layer-depth={branches.length}
      data-muted={muted ? "" : undefined}
      data-selected={state === "selected" ? "" : undefined}
      {...props}
    >
      {branches && (
        <span
          aria-hidden="true"
          className="text-foreground/20 pointer-events-none flex h-full shrink-0"
        >
          {[...branches.slice(-5)].map((branch, level, path) => (
            <span
              key={path.length - level}
              className={cn(
                "relative w-(--layer-indent) translate-x-1",
                branch === "├" &&
                  "before:absolute before:inset-y-0 before:start-1/2 before:border-s before:border-current",
                level === path.length - 1 &&
                  "after:absolute after:start-1/2 after:top-0 after:h-1/2 after:w-1/2 after:border-b after:border-current group-data-selected/layer-row:after:border-(--canvas-selected-muted)",
                level === path.length - 1 &&
                  branch === "└" &&
                  "after:rounded-es-(--chrome-radius) after:border-s"
              )}
            />
          ))}
        </span>
      )}
      {children}
    </div>
  );
};

const LayerTreeRowDisclosure = ({
  expanded,
  ...props
}: React.ComponentProps<"button"> & {
  expanded: boolean;
}) => {
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <Button
      size="icon-field"
      variant="ghost"
      aria-expanded={expanded}
      aria-label={expanded ? "Collapse container" : "Expand container"}
      className={cn(
        "text-muted-foreground hover:text-foreground relative w-5 shrink-0 border-0 [&_svg]:size-3",
        expanded &&
          "after:border-foreground/20 after:pointer-events-none after:absolute after:start-1/2 after:top-full after:h-[calc((var(--layer-row-height)-var(--field-icon-button))/2)] after:border-s"
      )}
      type="button"
      {...props}
    >
      <Chevron className="size-3" strokeWidth={2} />
    </Button>
  );
};

const LayerTreeRowSpacer = ({ className }: { className?: string }) => {
  return (
    <span
      aria-hidden="true"
      className={cn("pointer-events-none w-5 shrink-0", className)}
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
        "group-data-muted/layer-row:text-foreground/55 min-w-0 truncate font-medium whitespace-nowrap group-data-selected/layer-row:font-semibold",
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
      size="icon-chrome"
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
