import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";
import { createPortal } from "react-dom";
import { NodeContextMenuItems } from "@/components/context-menus/node-context-menu-items";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Tooltip, TooltipPopup } from "@/components/ui/tooltip";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { usePortalContainer } from "@/embed/container-context";
import { LayerMenuOptions } from "./layer-options";
import { ThumbnailImage } from "./layer-thumbnail-frame";
import { LayerTreeDragGhost } from "./layer-tree-drag-ghost";
import type { ActiveLayerDrag } from "./use-layer-drop";

export interface LayerPreviewState {
  anchor: HTMLElement;
  nodeId: string;
}

const LayerContextMenuContent = ({
  nodeId,
  onStartRenaming,
}: {
  nodeId: string;
  onStartRenaming: () => void;
}) => {
  const node = useEditorValue((editor) => editor.nodes.get(nodeId));

  if (!node) {
    return null;
  }

  return (
    <NodeContextMenuItems
      nodeId={nodeId}
      onStartRenaming={onStartRenaming}
      options={<LayerMenuOptions node={node} />}
    />
  );
};

export const LayerListContextMenu = ({
  children,
  nodeId,
  onContextMenuCapture,
  onOpenChange,
  onStartRenaming,
}: {
  children: ReactNode;
  nodeId: string | null;
  onContextMenuCapture: (event: MouseEvent<HTMLDivElement>) => void;
  onOpenChange: (open: boolean) => void;
  onStartRenaming: () => void;
}) => (
  <ContextMenu onOpenChange={onOpenChange} open={nodeId !== null}>
    <ContextMenuTrigger
      className="block w-full"
      onContextMenuCapture={onContextMenuCapture}
    >
      {children}
    </ContextMenuTrigger>
    {nodeId && (
      <LayerContextMenuContent
        nodeId={nodeId}
        onStartRenaming={onStartRenaming}
      />
    )}
  </ContextMenu>
);

export const LayerThumbnailPreviewOverlay = ({
  preview,
}: {
  preview: LayerPreviewState | null;
}) => {
  if (!preview) {
    return null;
  }

  return (
    <Tooltip disableHoverablePopup open>
      <TooltipPopup
        anchor={preview.anchor}
        side="right"
        sideOffset={12}
        variant="preview"
      >
        <div className="flex aspect-[4/5] w-24">
          <ThumbnailImage nodeId={preview.nodeId} part="content" />
        </div>
      </TooltipPopup>
    </Tooltip>
  );
};

export const LayerDragOverlayPortal = ({
  activeDrag,
  children,
  ghostRef,
  overlayRef,
  style,
}: {
  activeDrag: ActiveLayerDrag | null;
  children: ReactNode;
  ghostRef: Ref<HTMLDivElement>;
  overlayRef: Ref<HTMLDivElement>;
  style: CSSProperties;
}) => {
  const host = usePortalContainer();

  if (!(activeDrag && host)) {
    return null;
  }

  return createPortal(
    <div
      ref={overlayRef}
      style={{
        height: activeDrag.height,
        left: activeDrag.initialLeft,
        pointerEvents: "none",
        position: "fixed",
        top: activeDrag.initialTop,
        width: activeDrag.width,
        willChange: "transform",
        zIndex: 999,
      }}
    >
      <LayerTreeDragGhost
        nodeId={activeDrag.activeId}
        ref={ghostRef}
        style={style}
      >
        {children}
      </LayerTreeDragGhost>
    </div>,
    host
  );
};
