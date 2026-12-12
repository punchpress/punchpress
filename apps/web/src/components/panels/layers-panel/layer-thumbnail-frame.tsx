import { useCallback } from "react";
import { useLayerThumbnail } from "@/editor-react/use-layer-thumbnail";
import { cn } from "@/lib/utils";
import { renderLayerThumbnail } from "./layer-thumbnail-render";

export const ThumbnailImage = ({
  nodeId,
  part,
}: {
  nodeId: string;
  part: "content" | "mask" | "vectorMask";
}) => {
  const thumbnail = useLayerThumbnail(nodeId, part, renderLayerThumbnail);

  if (!thumbnail) {
    return null;
  }

  return typeof thumbnail === "string" ? (
    <img
      alt=""
      className="pointer-events-none max-h-full max-w-full object-contain"
      draggable={false}
      height={18}
      src={thumbnail}
      width={18}
    />
  ) : (
    <ThumbnailCanvas source={thumbnail} />
  );
};

const ThumbnailCanvas = ({ source }: { source: HTMLCanvasElement }) => {
  const ref = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) {
        return;
      }

      canvas.width = source.width;
      canvas.height = source.height;
      canvas.getContext("2d")?.drawImage(source, 0, 0);
    },
    [source]
  );

  return (
    <canvas
      className="pointer-events-none max-h-full max-w-full object-contain"
      ref={ref}
      style={{
        aspectRatio: `${source.width} / ${source.height}`,
        width: source.width >= source.height ? 18 : "auto",
        height: source.height > source.width ? 18 : "auto",
      }}
    />
  );
};

// The thumbnail slot. `target` draws Photoshop's corner brackets around the
// part that Brush and Eraser edit.
export const Frame = ({
  children,
  className,
  target = false,
  ...props
}: React.ComponentProps<"button"> & { target?: boolean }) => {
  return (
    <button
      className={cn(
        "bg-foreground/8 relative inline-flex size-[18px] shrink-0 items-center justify-center rounded-[2px] border-0 p-0 outline-none",
        className
      )}
      data-edit-target={target ? "" : undefined}
      tabIndex={-1}
      type="button"
      {...props}
    >
      {children}
      {target ? <TargetBrackets /> : null}
    </button>
  );
};

const TargetBrackets = () => (
  <svg
    aria-hidden="true"
    className="text-foreground pointer-events-none absolute -inset-[3px] size-6"
    fill="none"
    viewBox="0 0 24 24"
  >
    <path
      d="M1 7V1h6M17 1h6v6M23 17v6h-6M7 23H1v-6"
      stroke="currentColor"
      strokeWidth={1.5}
    />
  </svg>
);

export const DisabledCross = () => (
  <svg
    aria-hidden="true"
    className="text-destructive pointer-events-none absolute inset-0 size-full"
    fill="none"
    viewBox="0 0 18 18"
  >
    <path d="M2 2l14 14M16 2L2 16" stroke="currentColor" strokeWidth={2} />
  </svg>
);
