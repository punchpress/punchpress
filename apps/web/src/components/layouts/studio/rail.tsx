import { cn } from "@/lib/utils";

// A floating rail of toolbar buttons, stacked vertically for side rails or
// horizontally for docks and bars.
export const Rail = ({
  children,
  className,
  orientation = "vertical",
  ...props
}: {
  orientation?: "horizontal" | "vertical";
} & React.ComponentProps<"div">) => {
  return (
    <div
      className={cn(
        "pointer-events-auto flex items-center gap-px rounded-(--toolbar-radius) border bg-card not-dark:bg-clip-padding p-(--toolbar-pad) text-card-foreground",
        orientation === "vertical" ? "flex-col" : "flex-row",
        className
      )}
      data-orientation={orientation}
      data-slot="rail"
      {...props}
    >
      {children}
    </div>
  );
};

export const RailSeparator = () => {
  return (
    <div
      aria-hidden="true"
      className="my-(--toolbar-pad) h-px w-full shrink-0 bg-border"
    />
  );
};
