import type { Editor } from "@punchpress/engine";
import { createContext, useContext } from "react";
import { LinkIcon } from "@/components/icons/editing";
import { IndentIcon } from "@/components/icons/navigation";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import { DisabledCross, Frame, ThumbnailImage } from "./layer-thumbnail-frame";

type LayerMaskState = ReturnType<
  Editor["appearance"]["masks"]["getLayerState"]
>;

const RowContext = createContext<{
  nodeId: string;
  state: LayerMaskState;
}>({ nodeId: "", state: null });

const useRow = () => useContext(RowContext);

const Root = ({
  children,
  nodeId,
  state,
}: {
  children: React.ReactNode;
  nodeId: string;
  state: LayerMaskState;
}) => (
  <RowContext.Provider value={{ nodeId, state }}>
    {children}
  </RowContext.Provider>
);

const ClipArrow = () => {
  const clip = useRow().state?.clip;

  if (clip !== "clipped") {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className="text-foreground/50 inline-flex w-(--layer-indent) shrink-0 items-center justify-center"
      data-layer-clip-arrow=""
    >
      <IndentIcon className="size-3" strokeWidth={1.8} />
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
  const { nodeId, state } = useRow();
  const showsTarget = Boolean(
    state && (state.mask || state.vectorMask) && state.editPart === "content"
  );

  return (
    <Frame
      aria-label="Layer content"
      className={cn(
        children &&
          "text-foreground/58 group-data-muted/layer-row:text-foreground/34 bg-transparent"
      )}
      data-layer-thumbnail="content"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(event);

        if (!event.shiftKey) {
          editor.appearance.masks.edit("content", nodeId);
        }
      }}
      onDoubleClick={onDoubleClick}
      target={showsTarget}
    >
      {children ?? <ThumbnailImage nodeId={nodeId} part="content" />}
    </Frame>
  );
};

const Masks = () => {
  const { state } = useRow();

  if (!(state?.mask || state?.vectorMask)) {
    return null;
  }

  return (
    <>
      {state.mask ? (
        <>
          <Chain linked={state.maskLinked} part="mask" />
          <MaskThumbnail />
        </>
      ) : null}
      {state.vectorMask ? (
        <>
          <Chain linked={state.vectorMaskLinked} part="vectorMask" />
          <VectorMaskThumbnail />
        </>
      ) : null}
    </>
  );
};

const MaskThumbnail = () => {
  const editor = useEditor();
  const { nodeId, state } = useRow();
  const disabled = state?.mask === "disabled";
  const viewed = Boolean(state?.maskViewed);

  return (
    <Frame
      aria-label={disabled ? "Layer mask (disabled)" : "Layer mask"}
      aria-pressed={state?.editPart === "mask"}
      className={cn(viewed && "ring-foreground/70 ring-1")}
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
        }
      }}
      target={state?.editPart === "mask"}
    >
      <ThumbnailImage nodeId={nodeId} part="mask" />
      {disabled ? <DisabledCross /> : null}
    </Frame>
  );
};

const VectorMaskThumbnail = () => {
  const editor = useEditor();
  const { nodeId, state } = useRow();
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
          editor.appearance.masks.setVector({ enabled: disabled }, nodeId);
          return;
        }

        editor.appearance.masks.edit("vectorMask", nodeId);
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
  part,
}: {
  linked: boolean;
  part: "mask" | "vectorMask";
}) => {
  const editor = useEditor();
  const { nodeId } = useRow();
  const noun = part === "mask" ? "layer mask" : "vector mask";

  return (
    <button
      aria-label={linked ? `Unlink ${noun}` : `Link ${noun}`}
      aria-pressed={linked}
      className="text-foreground/55 inline-flex h-full w-2.5 shrink-0 items-center justify-center outline-none"
      data-mask-link={part}
      onClick={(event) => {
        event.stopPropagation();
        const patch = { linked: !linked };

        if (part === "mask") {
          editor.appearance.masks.set(patch, nodeId);
        } else {
          editor.appearance.masks.setVector(patch, nodeId);
        }
      }}
      tabIndex={-1}
      type="button"
    >
      <LinkIcon
        className={cn("size-2.5 -rotate-45", !linked && "opacity-0")}
        strokeWidth={2}
      />
    </button>
  );
};

export const LayerRowThumbnails = {
  ClipArrow,
  Root,
  Content,
  Masks,
};
