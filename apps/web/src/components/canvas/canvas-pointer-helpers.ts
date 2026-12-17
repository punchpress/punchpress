import type { Editor, ToolId } from "@punchpress/engine";
import type {
  PointerEvent as ReactPointerEvent,
  ProfilerOnRenderCallback,
} from "react";
import { round } from "@/lib/math";
import {
  measurePerf,
  PERF_SPANS,
  recordPerfSpan,
} from "@/performance/telemetry";
import {
  logInteractionCheckpoint,
  logInteractionNextPaint,
} from "../../performance/interaction-timing-log";
import { getCanvasClientPoint } from "./canvas-client-point";
import { handleCanvasNodePointerDown } from "./canvas-node/canvas-node-pointer-down";
import { getCanvasDeepLeafNodeIdAtPoint } from "./canvas-overlay/vector-path/canvas-node-hit-target";
import { startCanvasToolPlacementSession } from "./canvas-tool-placement-session";
import { isCanvasOverview } from "./overview/canvas-surface-mode";

export const recordCanvasReactRender: ProfilerOnRenderCallback = (
  _id,
  _phase,
  actualDuration,
  _baseDuration,
  startTime,
  commitTime
) => {
  const durationMs = Math.max(0, actualDuration);

  if (!(durationMs > 0)) {
    return;
  }

  recordPerfSpan({
    depth: 0,
    durationMs,
    endMs: commitTime,
    label: PERF_SPANS.renderCanvasReact,
    startMs: startTime,
  });
};

export const startCanvasPointerPress = (
  editor: Editor,
  event: ReactPointerEvent<HTMLDivElement>,
  point: { x: number; y: number }
) => {
  const overview = isCanvasOverview(editor);
  const hit = measurePerf(PERF_SPANS.pointerDownHitTestDeep, () =>
    overview
      ? editor.selection.getNodeIdAtPoint(point)
      : getCanvasDeepLeafNodeIdAtPoint(editor, event.clientX, event.clientY)
  );
  if (hit) {
    if (!overview) return false;
    handleCanvasNodePointerDown({ editor, event, hitId: hit });
    return true;
  }
  const frame = measurePerf(PERF_SPANS.pointerDownHitTestArtboard, () =>
    getTopmostVisibleArtboardIdAtPoint(editor, point)
  );
  if (!frame) return false;
  startCanvasArtboardBodyPress(editor, event, frame);
  return true;
};

const getTopmostVisibleArtboardIdAtPoint = (
  editor: Editor,
  point: { x: number; y: number }
) => {
  const candidates = editor.nodes.getSpatialIndex().queryArtboardIds({
    height: 0,
    maxX: point.x,
    maxY: point.y,
    minX: point.x,
    minY: point.y,
    width: 0,
  });

  return candidates.length > 0 ? (candidates.at(-1) ?? null) : null;
};

const startCanvasArtboardBodyPress = (
  editor: Editor,
  event: ReactPointerEvent<HTMLDivElement>,
  nodeId: string
) => {
  const wasSelected = editor.selection.isSelected(nodeId);
  const isAdditiveSelection = event.shiftKey;
  const startClientPoint = { x: event.clientX, y: event.clientY };
  let hasDragged = false;

  const handlePointerMove = (moveEvent: PointerEvent) => {
    hasDragged =
      hasDragged ||
      Math.hypot(
        moveEvent.clientX - startClientPoint.x,
        moveEvent.clientY - startClientPoint.y
      ) >= 3;
  };

  const handlePointerEnd = () => {
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointercancel", handlePointerEnd);
    window.removeEventListener("pointerup", handlePointerEnd);

    if (hasDragged) {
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

  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointercancel", handlePointerEnd);
  window.addEventListener("pointerup", handlePointerEnd);
};

export const stopPathEditingFromCanvasPress = (
  editor: Editor,
  activeTool: ToolId
) => {
  if (activeTool === "node") {
    editor.tools.setActive("pointer");
    return;
  }

  editor.tools.pathEditing.stop();
};

export const logCanvasPointerDownAccepted = ({
  activeTool,
  editor,
  event,
  timingStartedAt,
}: {
  activeTool: ToolId;
  editor: Editor;
  event: { target: EventTarget | null };
  timingStartedAt: number;
}) => {
  logInteractionCheckpoint("pointer.down.accepted", timingStartedAt, {
    activeTool,
    selectedNodeCount: editor.selection.ids.length,
    target: event.target instanceof Element ? event.target.tagName : null,
  });
};

export const logCanvasPointerDownDispatched = (
  editor: Editor,
  timingStartedAt: number
) => {
  logInteractionCheckpoint("pointer.down.dispatched", timingStartedAt, {
    selectedNodeCount: editor.selection.ids.length,
  });
  logInteractionNextPaint("pointer.down", timingStartedAt, () => ({
    selectedNodeCount: editor.selection.ids.length,
  }));
};

export const isVectorPaperPress = (
  event: { target: EventTarget | null },
  pathEditingNodeId: string | null
) =>
  Boolean(
    pathEditingNodeId &&
    event.target instanceof Element &&
    event.target.closest(".canvas-vector-paper")
  );

export const shouldIgnoreCanvasPointerTarget = (
  event: { target: EventTarget | null },
  activeTool: ToolId
) => {
  if (!(event.target instanceof Element)) {
    return true;
  }

  if (!event.target.closest(".canvas-surface")) {
    return true;
  }

  if (event.target.closest("[data-raster-crop-overlay]")) {
    return true;
  }

  if (event.target.closest("[data-pixel-selection-transform-controls]")) {
    return true;
  }

  if (activeTool === "comment") {
    return Boolean(event.target.closest("[data-testid='canvas-text-input']"));
  }

  if (
    event.target.closest("[data-node-id], [data-testid='canvas-text-input']")
  ) {
    return true;
  }

  const isRasterTool = activeTool === "brush" || activeTool === "eraser";
  const isPlacementTool =
    isRasterTool ||
    activeTool === "pen" ||
    activeTool === "shape" ||
    activeTool === "text";

  if (!isPlacementTool && event.target.closest("[data-artboard-body]")) {
    return true;
  }

  return Boolean(!isRasterTool && event.target.closest(".canvas-moveable"));
};

export const isPixelSelectionPress = (
  editor: Editor,
  event: { target: EventTarget | null; clientX: number; clientY: number }
) =>
  (editor.pixelSelection.capturesCanvasPresses ||
    (editor.tools.active === "pointer" &&
      editor.pixelSelection.isActive &&
      editor.pixelSelection.edit.hit(
        getCanvasClientPoint(editor, event.clientX, event.clientY)
      ) === 9)) &&
  event.target instanceof Element &&
  Boolean(event.target.closest(".canvas-surface, .canvas-moveable")) &&
  !event.target.closest(
    "[data-pixel-selection-transform-controls], [data-raster-crop-overlay]"
  );

export const startPixelSelectionPress = (
  editor: Editor,
  event: ReactPointerEvent<HTMLDivElement>
) => {
  const getCanvasPoint = (clientX: number, clientY: number) => {
    const point = getCanvasClientPoint(editor, clientX, clientY);

    return { x: round(point.x, 2), y: round(point.y, 2) };
  };

  event.preventDefault();
  event.stopPropagation();
  startCanvasToolPlacementSession({
    editor,
    event,
    getCanvasPoint,
    session: editor.tools.dispatchCanvasPointerDown({
      event,
      point: getCanvasPoint(event.clientX, event.clientY),
    }),
  });
};

export const isPanOrMenuPress = (
  event: { button: number },
  {
    activeTool,
    pixelSelectionPress,
    spacePressed,
  }: {
    activeTool: ToolId;
    pixelSelectionPress: boolean;
    spacePressed: boolean;
  }
) =>
  event.button !== 0 ||
  spacePressed ||
  (activeTool === "hand" && !pixelSelectionPress);

export const commitCropFromOutsidePress = (
  editor: Editor,
  event: { target: EventTarget | null }
) => {
  if (
    editor.raster.cropSession &&
    event.target instanceof Element &&
    !event.target.closest("[data-raster-crop-overlay]")
  ) {
    editor.raster.commitCrop();
  }
};
