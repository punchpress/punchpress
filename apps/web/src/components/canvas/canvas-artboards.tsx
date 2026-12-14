import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import { hasPointerMovedAtLeast } from "@/editor-react/pointer-gesture";
import { round } from "@/lib/math";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorSelectionDragSurfaceValue } from "../../editor-react/use-editor-selection-drag-surface-value";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";
import { getCanvasClientPoint } from "./canvas-client-point";
import { CanvasContextMenu } from "./canvas-context-menu";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "./canvas-gesture-events";

const CHECKER_SCREEN_PX = 16;

const ARTBOARD_LABEL_GAP_PX = 28;
const MIN_LABEL_ZOOM = 0.01;

const artboardIdsByNodes = new WeakMap<readonly unknown[], string[]>();

const selectArtboardIds = (editor: Editor): string[] => {
  const nodes = editor.nodes.all;
  let artboardIds = artboardIdsByNodes.get(nodes);

  if (!artboardIds) {
    artboardIds = nodes
      .filter((node) => node.type === "artboard")
      .filter((node) => editor.nodes.isEffectivelyVisible(node.id))
      .map((node) => node.id);
    artboardIdsByNodes.set(nodes, artboardIds);
  }

  return artboardIds;
};

const selectArtboard = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);
  const bounds = editor.nodes.getRenderFrame(nodeId)?.bounds;

  if (!(node?.type === "artboard" && bounds)) {
    return null;
  }

  const drag = editor.selection.preview.drag;
  const previewDelta = drag?.nodeIds?.includes(nodeId)
    ? (drag.delta ?? { x: 0, y: 0 })
    : { x: 0, y: 0 };

  return {
    background: node.background,
    height: bounds.height,
    minX: bounds.minX + previewDelta.x,
    minY: bounds.minY + previewDelta.y,
    name: node.name,
    selected: editor.selection.isSelected(nodeId),
    width: bounds.width,
  };
};

const useArtboard = (nodeId: string) => {
  return useEditorSelectionDragSurfaceValue((editor) =>
    selectArtboard(editor, nodeId)
  );
};

const startArtboardLabelDrag = ({
  editor,
  event,
  nodeId,
}: {
  editor: Editor;
  event: ReactPointerEvent<HTMLButtonElement>;
  nodeId: string;
}) => {
  if (event.button !== 0) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  const wasSelected = editor.selection.isSelected(nodeId);
  const isAdditiveSelection = event.shiftKey;
  const shouldDuplicate = event.altKey;

  if (!isAdditiveSelection) {
    editor.selection.ensure(nodeId);
  }

  const startClientPoint = { x: event.clientX, y: event.clientY };
  const startCanvasPoint = getCanvasClientPoint(
    editor,
    event.clientX,
    event.clientY
  );
  let dragSession: ReturnType<typeof editor.selection.transform.beginDrag> =
    null;

  const handlePointerMove = (moveEvent: GesturePointer) => {
    if (isAdditiveSelection) {
      return;
    }

    if (!(
      dragSession ||
      hasPointerMovedAtLeast(
        startClientPoint,
        { x: moveEvent.clientX, y: moveEvent.clientY },
        "pointerDrag"
      )
    )) {
      return;
    }

    if (!dragSession) {
      dragSession = editor.selection.transform.beginDrag({
        duplicate: shouldDuplicate,
        nodeId,
      });
    }

    if (!dragSession) {
      return;
    }

    const nextCanvasPoint = getCanvasClientPoint(
      editor,
      moveEvent.clientX,
      moveEvent.clientY
    );

    editor.selection.transform.updateDrag(dragSession, {
      lockAxis: moveEvent.shiftKey,
      offset: {
        x: round(nextCanvasPoint.x - startCanvasPoint.x, 2),
        y: round(nextCanvasPoint.y - startCanvasPoint.y, 2),
      },
      snap: !(moveEvent.metaKey || moveEvent.ctrlKey),
    });
  };

  const handlePointerEnd = (cancel = false) => {
    if (dragSession) {
      editor.selection.transform.endDrag(dragSession, { cancel });
      return;
    }

    if (cancel) {
      return;
    }

    if (isAdditiveSelection) {
      editor.selection.toggle(nodeId);
      return;
    }

    if (!wasSelected) {
      editor.selection.select(nodeId);
    }
  };

  attachCanvasGestureEvents({
    onCancel: () => handlePointerEnd(true),
    onFinish: () => handlePointerEnd(),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};

export const CanvasArtboards = ({ workingIds }: { workingIds: string[] }) => {
  const artboardIds = useEditorSelectionDragSurfaceValue(selectArtboardIds);

  return (
    <>
      <div className="pointer-events-none absolute inset-0">
        {artboardIds.map((nodeId) => (
          <CanvasArtboardBody key={nodeId} nodeId={nodeId} />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 z-10">
        {artboardIds.map((nodeId) => (
          <CanvasArtboardLabel
            working={workingIds.includes(nodeId)}
            key={nodeId}
            nodeId={nodeId}
          />
        ))}
      </div>
    </>
  );
};

const CanvasArtboardBody = ({ nodeId }: { nodeId: string }) => {
  const editor = useEditor();
  const artboard = useArtboard(nodeId);

  if (!artboard) {
    return null;
  }

  const isTransparent = editor.nodes.isTransparentArtboardBackground(
    artboard.background
  );

  return (
    <div
      className="pointer-events-auto absolute border border-[var(--designer-border)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
      data-artboard-body={nodeId}
      style={{
        backgroundColor: isTransparent
          ? "transparent"
          : (artboard.background ?? undefined),
        height: `${artboard.height}px`,
        left: `${artboard.minX}px`,
        top: `${artboard.minY}px`,
        width: `${artboard.width}px`,
      }}
    >
      {isTransparent ? <CanvasArtboardCheckerboard /> : null}
    </div>
  );
};

const CanvasArtboardCheckerboard = () => {
  const zoom = useEditorViewportValue(
    (activeEditor) => activeEditor.viewport.zoom
  );

  return (
    <div
      className="canvas-artboard-checkerboard absolute inset-0"
      style={{
        backgroundSize: `${CHECKER_SCREEN_PX / zoom}px ${CHECKER_SCREEN_PX / zoom}px`,
      }}
    />
  );
};

const CanvasArtboardLabel = ({
  nodeId,
  working,
}: {
  nodeId: string;
  working: boolean;
}) => {
  const editor = useEditor();
  const artboard = useArtboard(nodeId);
  const zoom = useEditorViewportValue((activeEditor) =>
    Math.max(activeEditor.viewport.zoom, MIN_LABEL_ZOOM)
  );

  if (!artboard) {
    return null;
  }

  const sizeLabel = `${Math.round(artboard.width)} x ${Math.round(artboard.height)}px`;

  return (
    <CanvasContextMenu nodeId={nodeId}>
      <button
        className="canvas-node canvas-cursor-grab group text-foreground/64 hover:text-foreground focus-visible:ring-ring data-[selected=true]:text-foreground pointer-events-auto absolute flex h-6 max-w-96 appearance-none items-center gap-2 rounded-[3px] bg-transparent px-1 py-0 text-left text-[12px] leading-none font-medium outline-none focus-visible:ring-2"
        data-node-id={nodeId}
        data-selected={artboard.selected ? "true" : "false"}
        onContextMenuCapture={() => {
          if (!editor.selection.isSelected(nodeId)) {
            editor.selection.select(nodeId);
          }
        }}
        onPointerDown={(event) =>
          startArtboardLabelDrag({
            editor,
            event,
            nodeId,
          })
        }
        style={{
          left: `${artboard.minX}px`,
          top: `${artboard.minY - (working ? 52 : ARTBOARD_LABEL_GAP_PX) / zoom}px`,
          maxWidth:
            working && artboard.width * zoom >= 240
              ? artboard.width * zoom - 208
              : undefined,
          transform: `scale(${1 / zoom})`,
          transformOrigin: "top left",
        }}
        title={`${artboard.name} - ${sizeLabel}`}
        type="button"
      >
        <span className="truncate">{artboard.name}</span>
        {working ? null : (
          <span className="text-foreground/38 group-data-[selected=true]:text-foreground/52 shrink-0 font-normal">
            {sizeLabel}
          </span>
        )}
      </button>
    </CanvasContextMenu>
  );
};
