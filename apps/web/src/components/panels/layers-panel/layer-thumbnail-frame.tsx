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

  return (
    <span
      className={cn(
        "inline-flex size-full",
        typeof thumbnail === "string" && part === "content" && "p-0.5",
        part === "content" && "layer-transparency"
      )}
    >
      {typeof thumbnail === "string" ? (
        <img
          alt=""
          className="pointer-events-none size-full object-contain"
          draggable={false}
          height={35}
          src={thumbnail}
          width={28}
        />
      ) : (
        <ThumbnailCanvas source={thumbnail} />
      )}
    </span>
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
      className="pointer-events-none size-full object-contain"
      ref={ref}
      style={{
        aspectRatio: `${source.width} / ${source.height}`,
      }}
    />
  );
};

export const Frame = ({
  children,
  className,
  target = false,
  ...props
}: React.ComponentProps<"button"> & { target?: boolean }) => {
  return (
    <button
      className={cn(
        "bg-foreground/8 after:border-foreground/10 relative inline-flex h-(--layer-preview-height) w-(--layer-preview-width) shrink-0 items-center justify-center overflow-hidden rounded-(--chrome-radius) border-0 p-0 outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border",
        target &&
          "ring-offset-background ring-2 ring-(--selection-accent) ring-offset-1",
        className
      )}
      data-edit-target={target ? "" : undefined}
      tabIndex={-1}
      type="button"
      {...props}
    >
      {children}
    </button>
  );
};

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
