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
        "bg-card text-card-foreground pointer-events-auto flex items-center gap-px rounded-(--toolbar-radius) border p-(--toolbar-pad) not-dark:bg-clip-padding",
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
    <div aria-hidden="true" className="bg-border mx-1 h-5 w-px shrink-0" />
  );
};
