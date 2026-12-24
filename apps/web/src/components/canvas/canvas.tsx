import type { ToolId } from "@punchpress/engine";
import {
  type PointerEvent as ReactPointerEvent,
  Profiler,
  useCallback,
  useRef,
  useState,
} from "react";
import InfiniteViewer from "react-infinite-viewer";
import { round } from "@/lib/math";
import { useCanvasNavigation } from "../../editor-react/use-canvas-navigation";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useComponents } from "../../embed/components-context";
import { useColorScheme } from "../../embed/theme-context";
import { getInteractionTimingStart } from "../../performance/interaction-timing-log";
import { shouldDisableCanvasOverlay } from "../../performance/performance-url-flags";
import { DesignerFloatingToolbar, DesignerFrame } from "../designer/designer";
import { CanvasBrushCursor } from "./canvas-brush-cursor";
import { getCanvasClientPoint } from "./canvas-client-point";
import { CanvasSurfaceContextMenu } from "./canvas-context-menu";
import { getCanvasCursorStyle } from "./canvas-cursor-assets";
import { CanvasCursorCompanion } from "./canvas-cursor-companion";
import { CanvasDotGrid } from "./canvas-dot-grid";
import { CanvasNodes } from "./canvas-nodes";
import { CanvasHostOverlays } from "./canvas-overlay/host-overlays";
import { CanvasStageOverlays } from "./canvas-overlay/stage-overlays";
import { CanvasPixelGrid } from "./canvas-pixel-grid";
import {
  commitCropFromOutsidePress,
  isPanOrMenuPress,
  isPixelSelectionPress,
  isVectorPaperPress,
  logCanvasPointerDownAccepted,
  logCanvasPointerDownDispatched,
  recordCanvasReactRender,
  shouldIgnoreCanvasPointerTarget,
  startCanvasPointerPress,
  startPixelSelectionPress,
  stopPathEditingFromCanvasPress,
} from "./canvas-pointer-helpers";
import { CanvasTextEditor } from "./canvas-text-editor";
import { startCanvasToolPlacementSession } from "./canvas-tool-placement-session";
import { CanvasCollaborators } from "./collaborators/canvas-collaborators";
import { CanvasOverviewSurface } from "./overview/canvas-overview-surface";
import { hoverOverviewNode } from "./overview/hover-overview-node";
import { useCanvasDrop } from "./use-canvas-drop";
import { useCanvasLassoTracking } from "./use-canvas-lasso-tracking";
import {
  syncHostPenCursorMode,
  useCanvasPenHover,
} from "./use-canvas-pen-hover";
import { useCanvasViewer } from "./use-canvas-viewer";
import { useCanvasZoomRaster } from "./use-canvas-zoom-raster";
import { usePixelCursor } from "./use-pixel-cursor";

// WARNING: Never put will-change: transform on a stage this big. Chromium freezes its raster scale and frames take seconds (2026-10).
const CANVAS_STAGE_MARGIN = 80_000;

// WARNING: Never pass a zoom prop to InfiniteViewer. Its React wrapper re-applies props on every update, which snaps the camera back (2026-10).
export const Canvas = () => {
  const editor = useEditor();
  const { Toolbar } = useComponents();
  useColorScheme();
  const activeTool = useEditorValue((_, state) => state.activeTool as ToolId);
  const pathEditingNodeId = useEditorValue(
    (_, state) => state.pathEditingNodeId
  );
  const penDirectSelectionMode = useEditorValue(
    (_, state) =>
      state.activeTool === "pen" && state.penDirectSelectionModifierPressed
  );
  const spacePressed = useEditorValue(
    (_, state) => state.spacePressed && !state.isPixelSelectionGestureActive
  );
  const shouldRenderOverlay = !shouldDisableCanvasOverlay();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const [hostElement, setHostElement] = useState<HTMLDivElement | null>(null);
  const { handlePanEnd, handleScroll, handleWheel, viewerRef } =
    useCanvasViewer(hostRef);
  useCanvasZoomRaster(hostElement);
  useCanvasNavigation(hostElement, handleWheel);
  const pixelCursor = usePixelCursor(hostElement);
  const trackLasso = useCanvasLassoTracking();
  const penHover = useCanvasPenHover({
    activeTool,
    hostRef,
    penDirectSelectionMode,
    spacePressed,
  });

  const handleHostRef = useCallback(
    (nextHostElement: HTMLDivElement | null) => {
      hostRef.current = nextHostElement;
      setHostElement(nextHostElement);
    },
    []
  );

  const getCanvasDropPoint = useCallback(
    (clientX: number, clientY: number) =>
      getCanvasClientPoint(editor, clientX, clientY),
    [editor]
  );
  const { handleCanvasDragOver, handleCanvasDrop } = useCanvasDrop({
    editor,
    getCanvasPoint: getCanvasDropPoint,
  });
  const handleCanvasPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const timingStartedAt = getInteractionTimingStart();
      const pixelSelectionPress = isPixelSelectionPress(editor, event);

      if (
        isPanOrMenuPress(event, {
          activeTool,
          pixelSelectionPress,
          spacePressed,
        })
      ) {
        return;
      }

      commitCropFromOutsidePress(editor, event);

      if (pixelSelectionPress) {
        startPixelSelectionPress(editor, event);
        return;
      }

      if (
        isVectorPaperPress(event, pathEditingNodeId) ||
        shouldIgnoreCanvasPointerTarget(event, activeTool)
      ) {
        return;
      }

      const point = getCanvasClientPoint(editor, event.clientX, event.clientY);

      if (activeTool === "comment") {
        event.stopPropagation();
      }

      logCanvasPointerDownAccepted({
        activeTool,
        editor,
        event,
        timingStartedAt,
      });

      if (pathEditingNodeId && activeTool !== "pen") {
        event.preventDefault();
        event.stopPropagation();
        stopPathEditingFromCanvasPress(editor, activeTool);
        return;
      }

      if (
        activeTool === "pointer" &&
        startCanvasPointerPress(editor, event, point)
      ) {
        return;
      }

      startCanvasToolPlacementSession({
        editor,
        event,
        getCanvasPoint: (clientX, clientY) =>
          getCanvasClientPoint(editor, clientX, clientY),
        session: editor.tools.dispatchCanvasPointerDown({
          event,
          point: {
            x: round(point.x, 2),
            y: round(point.y, 2),
          },
        }),
      });
      logCanvasPointerDownDispatched(editor, timingStartedAt);
      syncHostPenCursorMode(
        hostRef.current,
        activeTool,
        editor,
        penDirectSelectionMode
      );
    },
    [
      activeTool,
      editor,
      pathEditingNodeId,
      penDirectSelectionMode,
      spacePressed,
    ]
  );

  return (
    <DesignerFrame>
      <CanvasSurfaceContextMenu>
        <div
          className="canvas-host relative flex min-h-0 flex-1"
          data-panning={
            spacePressed || activeTool === "hand" ? "true" : undefined
          }
          data-tool={activeTool}
          data-pixel-cursor={pixelCursor ? "true" : undefined}
          onDoubleClickCapture={(event) => {
            if (
              activeTool === "comment" ||
              isPixelSelectionPress(editor, event)
            ) {
              event.stopPropagation();
            }
          }}
          onDragOverCapture={handleCanvasDragOver}
          onDropCapture={handleCanvasDrop}
          onPointerDownCapture={handleCanvasPointerDown}
          onPointerLeave={() => {
            penHover.handlePointerLeave();
            editor.collaboration.setPointer(null);
          }}
          onPointerMoveCapture={(event) => {
            penHover.handlePointerMove(event);
            trackLasso(event);
            const point = getCanvasClientPoint(
              editor,
              event.clientX,
              event.clientY
            );
            hoverOverviewNode(editor, event, point);
            editor.collaboration.setPointer(point);
          }}
          ref={handleHostRef}
          style={{
            ...getCanvasCursorStyle(),
            ...{ "--pixel-cursor": pixelCursor },
          }}
        >
          <InfiniteViewer
            className="canvas-surface relative z-[1] h-full w-full"
            margin={CANVAS_STAGE_MARGIN}
            onDragEnd={handlePanEnd}
            onScroll={handleScroll}
            ref={viewerRef}
            threshold={0}
            useAutoZoom
            useMouseDrag={spacePressed || activeTool === "hand"}
            useWheelPinch={false}
            useWheelScroll
            zoomRange={[editor.viewport.minZoom, editor.viewport.maxZoom]}
          >
            <div
              className="relative h-full w-full overflow-visible border-0 bg-transparent shadow-none"
              data-testid="canvas-stage"
            >
              <Profiler id="canvas" onRender={recordCanvasReactRender}>
                <CanvasDotGrid
                  originX={-CANVAS_STAGE_MARGIN}
                  originY={-CANVAS_STAGE_MARGIN}
                  stageMargin={CANVAS_STAGE_MARGIN}
                />
                <CanvasCollaborators>
                  <CanvasNodes />
                  <CanvasPixelGrid />
                  <CanvasStageOverlays />
                </CanvasCollaborators>
                <CanvasTextEditor />
              </Profiler>
            </div>
          </InfiniteViewer>

          <CanvasOverviewSurface hostElement={hostElement} />

          {Toolbar ? (
            <DesignerFloatingToolbar>
              <Toolbar />
            </DesignerFloatingToolbar>
          ) : null}

          <CanvasCursorCompanion hostElement={hostElement} />
          <CanvasBrushCursor hostElement={hostElement} />

          {shouldRenderOverlay && hostElement ? <CanvasHostOverlays /> : null}
        </div>
      </CanvasSurfaceContextMenu>
    </DesignerFrame>
  );
};
