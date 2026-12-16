import type { Editor } from "@punchpress/engine";
import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import { DisabledCross, Frame, ThumbnailImage } from "./layer-thumbnail-frame";
import { maskDrag } from "./mask-drag";

export type LayerMaskState = ReturnType<
  Editor["appearance"]["masks"]["getLayerState"]
>;

export type LayerPreviewHoverHandler = (
  nodeId: string,
  anchor: HTMLElement | null
) => void;

const RowContext = createContext<{
  nodeId: string;
  onPreviewHover?: LayerPreviewHoverHandler;
  onPreviewLeave?: (nodeId: string) => void;
  state: LayerMaskState;
}>({ nodeId: "", state: null });

const useRow = () => useContext(RowContext);

const Root = ({
  children,
  nodeId,
  onPreviewHover,
  onPreviewLeave,
  state,
}: {
  children: React.ReactNode;
  nodeId: string;
  onPreviewHover?: LayerPreviewHoverHandler;
  onPreviewLeave?: (nodeId: string) => void;
  state: LayerMaskState;
}) => (
  <RowContext.Provider
    value={{ nodeId, onPreviewHover, onPreviewLeave, state }}
  >
    {children}
  </RowContext.Provider>
);

const ClipBranch = () => {
  if (useRow().state?.clip !== "clipped") return null;
  return (
    <span
      aria-hidden="true"
      data-clip-branch=""
      className="relative h-full w-6 shrink-0 [--clip-line:color-mix(in_srgb,var(--foreground)_32%,transparent)] @max-[148px]/layer:w-5"
    >
      <span className="absolute start-[calc(var(--layer-preview-width)/2)] end-0 top-1/2 bottom-0 rounded-ss-[6px] border-s border-t border-(--clip-line)" />
    </span>
  );
};

const Content = ({
  children,
  onDoubleClick,
  onSelect,
}: {
  children?: React.ReactNode;
  onDoubleClick?: () => void;
  onSelect: (event?: { shiftKey: boolean }) => void;
}) => {
  const editor = useEditor();
  const { nodeId, onPreviewHover, onPreviewLeave, state } = useRow();
  const showsTarget = Boolean(
    state && (state.mask || state.vectorMask) && state.editPart === "content"
  );

  return (
    <Frame
      aria-label="Layer content"
      className={cn(
        children &&
          "text-foreground/58 group-data-muted/layer-row:text-foreground/34 bg-transparent after:hidden"
      )}
      data-layer-thumbnail="content"
      onClick={(event) => {
        event.stopPropagation();
        if (event.metaKey || event.ctrlKey) {
          void editor.nodes.loadTransparency(nodeId, event);
          return;
        }
        onSelect(event);

        if (!event.shiftKey) {
          editor.appearance.masks.edit("content", nodeId);
        }
      }}
      onDoubleClick={onDoubleClick}
      onPointerEnter={
        children || !onPreviewHover
          ? undefined
          : (event) => {
              onPreviewHover(
                nodeId,
                event.currentTarget.closest<HTMLElement>("[data-layer-row-id]")
              );
            }
      }
      onPointerLeave={
        children || !onPreviewLeave ? undefined : () => onPreviewLeave(nodeId)
      }
      target={showsTarget}
    >
      {children ?? <ThumbnailImage nodeId={nodeId} part="content" />}
    </Frame>
  );
};

const Masks = ({ onInspect }: { onInspect: () => void }) => {
  const { state } = useRow();
  return (
    <>
      {state?.mask && <MaskThumbnail onInspect={onInspect} />}
      {state?.vectorMask && <VectorMaskThumbnail onInspect={onInspect} />}
    </>
  );
};
const MaskThumbnail = ({ onInspect }: { onInspect: () => void }) => {
  const editor = useEditor();
  const { nodeId, state } = useRow();
  const disabled = state?.mask === "disabled";
  const viewed = Boolean(state?.maskViewed);

  return (
    <Frame
      aria-label={disabled ? "Layer mask (disabled)" : "Layer mask"}
      aria-pressed={state?.editPart === "mask"}
      className={cn(viewed && "ring-foreground/70 ring-1")}
      {...maskDrag(nodeId, "mask")}
      data-layer-thumbnail="mask"
      data-mask-disabled={disabled ? "" : undefined}
      data-mask-viewed={viewed ? "" : undefined}
      onClick={(event) => {
        event.stopPropagation();

        if (event.metaKey || event.ctrlKey) {
          editor.pixelSelection.loadMask(nodeId, {
            altKey: event.altKey,
            shiftKey: event.shiftKey,
          });
          return;
        }

        if (event.shiftKey) {
          editor.appearance.masks.set({ enabled: disabled }, nodeId);
          return;
        }

        editor.appearance.masks.edit("mask", nodeId);

        if (event.altKey) {
          editor.appearance.masks.view(viewed ? null : nodeId);
        } else {
          onInspect();
        }
      }}
      target={state?.editPart === "mask"}
    >
      <ThumbnailImage nodeId={nodeId} part="mask" />
      {disabled ? <DisabledCross /> : null}
    </Frame>
  );
};

const VectorMaskThumbnail = ({ onInspect }: { onInspect: () => void }) => {
  const editor = useEditor();
  const { nodeId, state } = useRow();
  const disabled = state?.vectorMask === "disabled";

  return (
    <Frame
      aria-label={disabled ? "Vector mask (disabled)" : "Vector mask"}
      aria-pressed={state?.editPart === "vectorMask"}
      {...maskDrag(nodeId, "vectorMask")}
      data-layer-thumbnail="vector-mask"
      data-mask-disabled={disabled ? "" : undefined}
      onClick={(event) => {
        event.stopPropagation();

        if (event.shiftKey) {
          editor.appearance.masks.setVector({ enabled: disabled }, nodeId);
          return;
        }

        editor.appearance.masks.edit("vectorMask", nodeId);
        if (!(event.metaKey || event.ctrlKey || event.altKey)) onInspect();
      }}
      target={state?.editPart === "vectorMask"}
    >
      <ThumbnailImage nodeId={nodeId} part="vectorMask" />
      {disabled ? <DisabledCross /> : null}
    </Frame>
  );
};

export const LayerRowThumbnails = {
  ClipBranch,
  Root,
  Content,
  Masks,
};
