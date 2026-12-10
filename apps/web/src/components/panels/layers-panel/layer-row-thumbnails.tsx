import { CornerDownRightIcon, Link2Icon } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { useLayerThumbnail } from "./use-layer-thumbnail";

// Photoshop's thumbnail strip on a layer row:
// <LayerRowThumbnails.ClipArrow nodeId />          ↳ on clipped rows
// <LayerRowThumbnails.Content nodeId onSelect />  content (or a node icon)
// <LayerRowThumbnails.Masks nodeId />             chain, mask, chain, vector
// Each part reads the layer's mask state itself.

const useLayerMaskState = (nodeId: string) =>
  useEditorValue((editor) => editor.getLayerMaskState(nodeId));

const ClipArrow = ({ nodeId }: { nodeId: string }) => {
  const clip = useLayerMaskState(nodeId)?.clip;

  if (clip !== "clipped") {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex w-(--layer-indent) shrink-0 items-center justify-center text-foreground/50"
      data-layer-clip-arrow=""
    >
      <CornerDownRightIcon className="size-3" strokeWidth={1.8} />
    </span>
  );
};

// Clicking the content thumbnail selects the layer and makes its pixels the
// edit target. `children` replaces the thumbnail (container and menu icons).
const Content = ({
  children,
  nodeId,
  onDoubleClick,
  onSelect,
}: {
  children?: React.ReactNode;
  nodeId: string;
  onDoubleClick?: () => void;
  onSelect: (event?: { shiftKey: boolean }) => void;
}) => {
  const editor = useEditor();
  const state = useLayerMaskState(nodeId);
  const showsTarget = Boolean(
    state && (state.mask || state.vectorMask) && state.editPart === "content"
  );

  return (
    <Frame
      aria-label="Layer content"
      className={cn(
        children &&
          "bg-transparent text-foreground/58 group-data-muted/layer-row:text-foreground/34"
      )}
      data-layer-thumbnail="content"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(event);

        if (!event.shiftKey) {
          editor.editMask("content", nodeId);
        }
      }}
      onDoubleClick={onDoubleClick}
      target={showsTarget}
    >
      {children ?? <ThumbnailImage nodeId={nodeId} part="content" />}
    </Frame>
  );
};

const Masks = ({ nodeId }: { nodeId: string }) => {
  const state = useLayerMaskState(nodeId);

  if (!(state?.mask || state?.vectorMask)) {
    return null;
  }

  return (
    <>
      {state.mask ? (
        <>
          <Chain linked={state.maskLinked} nodeId={nodeId} part="mask" />
          <MaskThumbnail nodeId={nodeId} />
        </>
      ) : null}
      {state.vectorMask ? (
        <>
          <Chain
            linked={state.vectorMaskLinked}
            nodeId={nodeId}
            part="vectorMask"
          />
          <VectorMaskThumbnail nodeId={nodeId} />
        </>
      ) : null}
    </>
  );
};

// Click edits the mask, Shift-click disables it, Alt-click shows it alone.
const MaskThumbnail = ({ nodeId }: { nodeId: string }) => {
  const editor = useEditor();
  const state = useLayerMaskState(nodeId);
  const disabled = state?.mask === "disabled";
  const viewed = Boolean(state?.maskViewed);

  return (
    <Frame
      aria-label={disabled ? "Layer mask (disabled)" : "Layer mask"}
      aria-pressed={state?.editPart === "mask"}
      className={cn(viewed && "ring-1 ring-foreground/70")}
      data-layer-thumbnail="mask"
      data-mask-disabled={disabled ? "" : undefined}
      data-mask-viewed={viewed ? "" : undefined}
      onClick={(event) => {
        event.stopPropagation();

        if (event.shiftKey) {
          editor.setMask({ enabled: disabled }, nodeId);
          return;
        }

        editor.editMask("mask", nodeId);

        if (event.altKey) {
          editor.viewMask(viewed ? null : nodeId);
        }
      }}
      target={state?.editPart === "mask"}
    >
      <ThumbnailImage nodeId={nodeId} part="mask" />
      {disabled ? <DisabledCross /> : null}
    </Frame>
  );
};

const VectorMaskThumbnail = ({ nodeId }: { nodeId: string }) => {
  const editor = useEditor();
  const state = useLayerMaskState(nodeId);
  const disabled = state?.vectorMask === "disabled";

  return (
    <Frame
      aria-label={disabled ? "Vector mask (disabled)" : "Vector mask"}
      aria-pressed={state?.editPart === "vectorMask"}
      data-layer-thumbnail="vector-mask"
      data-mask-disabled={disabled ? "" : undefined}
      onClick={(event) => {
        event.stopPropagation();

        if (event.shiftKey) {
          editor.setVectorMask({ enabled: disabled }, nodeId);
          return;
        }

        editor.editMask("vectorMask", nodeId);
      }}
      target={state?.editPart === "vectorMask"}
    >
      <ThumbnailImage nodeId={nodeId} part="vectorMask" />
      {disabled ? <DisabledCross /> : null}
    </Frame>
  );
};

const Chain = ({
  linked,
  nodeId,
  part,
}: {
  linked: boolean;
  nodeId: string;
  part: "mask" | "vectorMask";
}) => {
  const editor = useEditor();
  const noun = part === "mask" ? "layer mask" : "vector mask";

  return (
    <button
      aria-label={linked ? `Unlink ${noun}` : `Link ${noun}`}
      aria-pressed={linked}
      className="inline-flex h-full w-2.5 shrink-0 items-center justify-center text-foreground/55 outline-none"
      data-mask-link={part}
      onClick={(event) => {
        event.stopPropagation();
        const patch = { linked: !linked };

        if (part === "mask") {
          editor.setMask(patch, nodeId);
        } else {
          editor.setVectorMask(patch, nodeId);
        }
      }}
      tabIndex={-1}
      type="button"
    >
      <Link2Icon
        className={cn("size-2.5 -rotate-45", !linked && "opacity-0")}
        strokeWidth={2}
      />
    </button>
  );
};

const ThumbnailImage = ({
  nodeId,
  part,
}: {
  nodeId: string;
  part: "content" | "mask" | "vectorMask";
}) => {
  const thumbnail = useLayerThumbnail(nodeId, part);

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
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;

    if (!canvas) {
      return;
    }

    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
  }, [source]);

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
const Frame = ({
  children,
  className,
  target = false,
  ...props
}: React.ComponentProps<"button"> & { target?: boolean }) => {
  return (
    <button
      className={cn(
        "relative inline-flex size-[18px] shrink-0 items-center justify-center rounded-[2px] border-0 bg-foreground/8 p-0 outline-none",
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
    className="pointer-events-none absolute -inset-[3px] size-6 text-foreground"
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

const DisabledCross = () => (
  <svg
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 size-full text-destructive"
    fill="none"
    viewBox="0 0 18 18"
  >
    <path d="M2 2l14 14M16 2L2 16" stroke="currentColor" strokeWidth={2} />
  </svg>
);

export const LayerRowThumbnails = {
  ClipArrow,
  Content,
  Masks,
};
