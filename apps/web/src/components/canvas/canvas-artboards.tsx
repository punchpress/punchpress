import { type CSSProperties, useLayoutEffect, useMemo, useRef } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorSelectionDragSurfaceValue } from "../../editor-react/use-editor-selection-drag-surface-value";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";
import { selectArtboard, selectArtboardIds } from "./canvas-artboard-selectors";
import { OVERVIEW_LOD_ZOOM_THRESHOLD } from "./canvas-nodes";
import {
  SURFACE_ARTBOARD_THRESHOLD,
  useCanvasSurfaceMode,
} from "./overview/canvas-surface-mode";
import { startArtboardLabelDrag } from "./start-artboard-label-drag";
import { useCanvasCullBounds } from "./use-canvas-cull-bounds";

const CHECKER_SCREEN_PX = 16;

const ARTBOARD_LABEL_GAP_PX = 28;
const MIN_LABEL_ZOOM = 0.01;
const CULL_ARTBOARD_THRESHOLD = SURFACE_ARTBOARD_THRESHOLD;

const useArtboard = (nodeId: string) => {
  return useEditorSelectionDragSurfaceValue((editor) =>
    selectArtboard(editor, nodeId)
  );
};

export const CanvasArtboards = ({ workingIds }: { workingIds: string[] }) => {
  const editor = useEditor();
  const allArtboardIds = useEditorValue(selectArtboardIds);
  const selectedNodeIds = useEditorValue((_, state) => state.selectedNodeIds);
  const shouldCull = allArtboardIds.length > CULL_ARTBOARD_THRESHOLD;
  const surfaceMode = useCanvasSurfaceMode(shouldCull);
  const cullBounds = useCanvasCullBounds(shouldCull);
  const bodiesRef = useRef<HTMLDivElement | null>(null);
  const labelsRef = useRef<HTMLDivElement | null>(null);

  const artboardIds = useMemo(() => {
    if (!shouldCull) {
      return allArtboardIds;
    }

    if (surfaceMode === "overview") {
      const pinned = new Set<string>(selectedNodeIds);
      for (const nodeId of workingIds) {
        pinned.add(nodeId);
      }
      const dragNodeIds = editor.selection.preview.drag?.nodeIds;
      if (dragNodeIds) {
        for (const nodeId of dragNodeIds) {
          pinned.add(nodeId);
        }
      }
      return allArtboardIds.filter((nodeId) => pinned.has(nodeId));
    }

    if (!cullBounds) {
      return allArtboardIds;
    }

    const visibleSet = new Set(
      editor.nodes.getSpatialIndex().queryArtboardIds(cullBounds)
    );
    for (const nodeId of selectedNodeIds) {
      visibleSet.add(nodeId);
    }
    for (const nodeId of workingIds) {
      visibleSet.add(nodeId);
    }
    const dragNodeIds = editor.selection.preview.drag?.nodeIds;
    if (dragNodeIds) {
      for (const nodeId of dragNodeIds) {
        visibleSet.add(nodeId);
      }
    }

    return allArtboardIds.filter((nodeId) => visibleSet.has(nodeId));
  }, [
    allArtboardIds,
    cullBounds,
    editor,
    selectedNodeIds,
    shouldCull,
    surfaceMode,
    workingIds,
  ]);

  useLayoutEffect(() => {
    let lastAppliedZoom = Number.NaN;
    let lastOverview = false;

    const syncZoomVar = () => {
      const nextZoom = Math.max(editor.viewport.zoom, MIN_LABEL_ZOOM);
      if (nextZoom === lastAppliedZoom) {
        return;
      }

      lastAppliedZoom = nextZoom;
      const invZoom = String(1 / nextZoom);
      bodiesRef.current?.style.setProperty("--canvas-inv-zoom", invZoom);
      labelsRef.current?.style.setProperty("--canvas-inv-zoom", invZoom);

      const isOverview = shouldCull && nextZoom < OVERVIEW_LOD_ZOOM_THRESHOLD;
      if (isOverview !== lastOverview && bodiesRef.current) {
        lastOverview = isOverview;
        if (isOverview) {
          bodiesRef.current.dataset.canvasLod = "overview";
        } else {
          delete bodiesRef.current.dataset.canvasLod;
        }
      }
    };

    syncZoomVar();
    return editor.viewport.subscribePresentation(syncZoomVar);
  }, [editor, shouldCull]);

  return (
    <>
      <div className="pointer-events-none absolute inset-0" ref={bodiesRef}>
        {artboardIds.map((nodeId) => (
          <CanvasArtboardBody key={nodeId} nodeId={nodeId} />
        ))}
      </div>

      <div
        className="pointer-events-none absolute inset-0 z-10"
        ref={labelsRef}
      >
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

const CHECKERBOARD_STYLE = {
  backgroundSize: `calc(${CHECKER_SCREEN_PX}px * var(--canvas-inv-zoom, 1)) calc(${CHECKER_SCREEN_PX}px * var(--canvas-inv-zoom, 1))`,
} as const;

const CanvasArtboardCheckerboard = () => {
  return (
    <div
      className="canvas-artboard-checkerboard absolute inset-0"
      style={CHECKERBOARD_STYLE}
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
  if (working) {
    return <WorkingCanvasArtboardLabel nodeId={nodeId} />;
  }

  return <IdleCanvasArtboardLabel nodeId={nodeId} />;
};

interface CanvasArtboardLabelButtonProps {
  artboard: NonNullable<ReturnType<typeof selectArtboard>>;
  nodeId: string;
  showSize: boolean;
  style: CSSProperties;
}

const CanvasArtboardLabelButton = ({
  artboard,
  nodeId,
  showSize,
  style,
}: CanvasArtboardLabelButtonProps) => {
  const editor = useEditor();
  const sizeLabel = `${Math.round(artboard.width)} x ${Math.round(artboard.height)}px`;

  return (
    <button
      className="canvas-node canvas-cursor-grab group text-foreground/64 hover:text-foreground focus-visible:ring-ring data-[selected=true]:text-foreground pointer-events-auto absolute flex h-6 max-w-96 appearance-none items-center gap-2 rounded-[3px] bg-transparent px-1 py-0 text-left text-[12px] leading-none font-medium outline-none focus-visible:ring-2"
      data-canvas-context-node-id={nodeId}
      data-canvas-context-resolve="direct"
      data-node-id={nodeId}
      data-selected={artboard.selected ? "true" : "false"}
      onPointerDown={(event) =>
        startArtboardLabelDrag({
          editor,
          event,
          nodeId,
        })
      }
      style={style}
      title={`${artboard.name} - ${sizeLabel}`}
      type="button"
    >
      <span className="truncate">{artboard.name}</span>
      {showSize ? (
        <span className="text-foreground/38 group-data-[selected=true]:text-foreground/52 shrink-0 font-normal">
          {sizeLabel}
        </span>
      ) : null}
    </button>
  );
};

const IdleCanvasArtboardLabel = ({ nodeId }: { nodeId: string }) => {
  const artboard = useArtboard(nodeId);

  if (!artboard) {
    return null;
  }

  return (
    <CanvasArtboardLabelButton
      artboard={artboard}
      nodeId={nodeId}
      showSize
      style={{
        left: `${artboard.minX}px`,
        top: `${artboard.minY}px`,
        transform: `scale(var(--canvas-inv-zoom, 1)) translateY(-${ARTBOARD_LABEL_GAP_PX}px)`,
        transformOrigin: "top left",
      }}
    />
  );
};

const WorkingCanvasArtboardLabel = ({ nodeId }: { nodeId: string }) => {
  const artboard = useArtboard(nodeId);
  const zoom = useEditorViewportValue((activeEditor) =>
    Math.max(activeEditor.viewport.zoom, MIN_LABEL_ZOOM)
  );

  if (!artboard) {
    return null;
  }

  return (
    <CanvasArtboardLabelButton
      artboard={artboard}
      nodeId={nodeId}
      showSize={false}
      style={{
        left: `${artboard.minX}px`,
        maxWidth:
          artboard.width * zoom >= 240
            ? artboard.width * zoom - 208
            : undefined,
        top: `${artboard.minY - 52 / zoom}px`,
        transform: `scale(${1 / zoom})`,
        transformOrigin: "top left",
      }}
    />
  );
};
