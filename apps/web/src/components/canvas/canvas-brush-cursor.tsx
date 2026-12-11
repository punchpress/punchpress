import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { getCachedHostRect } from "./canvas-client-point";

interface BrushCursorPosition {
  x: number;
  y: number;
}

const isRasterTool = (toolId: string) => {
  return toolId === "brush" || toolId === "eraser";
};

// Quick Selection paints a selection with the same round cursor.
const hasBrushCursor = (toolId: string) => {
  return isRasterTool(toolId) || toolId === "quickSelection";
};

const getBrushCursorSize = (editor, toolId: string): number | null => {
  return toolId === "quickSelection"
    ? editor.selectionToolSettings.quickSelectionSize
    : (editor.getBrushToolSettings(toolId)?.size ?? null);
};

const isBrushCursorTarget = (target: EventTarget | null) => {
  return Boolean(
    target instanceof Element &&
      target.closest(
        [".canvas-surface", ".canvas-node", ".canvas-vector-paper"].join(",")
      )
  );
};

const getBrushCursorPosition = (
  hostElement: HTMLDivElement,
  event: PointerEvent,
  target: EventTarget | null
): BrushCursorPosition | null => {
  if (!isBrushCursorTarget(target)) {
    return null;
  }

  const rect = getCachedHostRect(hostElement);

  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
};

const getActiveTargetRevision = (editor, state) => {
  const parts: string[] = [
    state.activeLayerId || "",
    state.selectedNodeIds.join(","),
  ];
  let currentId = state.activeLayerId;

  while (currentId && currentId !== "root") {
    const node = editor.getNode(currentId);

    if (!node) {
      break;
    }

    parts.push(
      `${node.id}:${node.type}:${node.visible}:${node.locked ?? ""}:${Boolean(node.mask)}`
    );
    currentId = node.parentId;
  }

  return parts.join("|");
};

interface RestingPointer {
  event: PointerEvent;
  target: EventTarget | null;
}

interface BrushCursorProps {
  hostElement: HTMLDivElement | null;
  restingPointerRef: { current: RestingPointer | null };
}

// Only raster tools pay for the cursor's camera, pointer, and target
// subscriptions. A ref-only pointer tracker stays mounted so switching to
// Brush or Eraser over a resting pointer shows the cursor at once.
export const CanvasBrushCursor = ({
  hostElement,
}: {
  hostElement: HTMLDivElement | null;
}) => {
  const isActive = useEditorValue((_, state) =>
    hasBrushCursor(state.activeTool)
  );
  const restingPointerRef = useRef<RestingPointer | null>(null);

  useEffect(() => {
    if (!hostElement) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      restingPointerRef.current = { event, target: event.target };
    };
    const handlePointerLeave = () => {
      restingPointerRef.current = null;
    };

    hostElement.addEventListener("pointermove", handlePointerMove, true);
    hostElement.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      hostElement.removeEventListener("pointermove", handlePointerMove, true);
      hostElement.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [hostElement]);

  return isActive ? (
    <ActiveBrushCursor
      hostElement={hostElement}
      restingPointerRef={restingPointerRef}
    />
  ) : null;
};

const ActiveBrushCursor = ({
  hostElement,
  restingPointerRef,
}: BrushCursorProps) => {
  const editor = useEditor();
  const {
    x: viewportX,
    y: viewportY,
    zoom,
  } = useLiveViewportPresentation(editor);
  const { activeTool, brushSize, resizeAnchor, targetRevision } =
    useEditorValue((editor, state) => {
      return {
        activeTool: state.activeTool,
        brushSize: getBrushCursorSize(editor, state.activeTool),
        resizeAnchor: state.brushResizeAnchor,
        targetRevision: getActiveTargetRevision(editor, state),
      };
    });
  const [position, setPosition] = useState<BrushCursorPosition | null>(null);

  // Resolve the resting pointer after the tool switch commits: chrome under
  // it (a selection overlay) only leaves the DOM in that commit.
  useLayoutEffect(() => {
    const resting = restingPointerRef.current;

    if (!(resting && hostElement)) {
      return;
    }

    setPosition(
      getBrushCursorPosition(
        hostElement,
        resting.event,
        document.elementFromPoint(resting.event.clientX, resting.event.clientY)
      )
    );
  }, [hostElement, restingPointerRef]);

  useEffect(() => {
    if (!hostElement) {
      setPosition(null);
      return;
    }

    let frameId = 0;
    let pendingPosition: BrushCursorPosition | null = null;

    const flushPosition = () => {
      frameId = 0;
      setPosition(pendingPosition);
    };

    const schedulePosition = (nextPosition: BrushCursorPosition | null) => {
      pendingPosition = nextPosition;

      if (frameId) {
        return;
      }

      frameId = window.requestAnimationFrame(flushPosition);
    };

    const handlePointerMove = (event: PointerEvent) => {
      schedulePosition(
        getBrushCursorPosition(
          hostElement,
          event,
          isBrushCursorTarget(event.target)
            ? event.target
            : document.elementFromPoint(event.clientX, event.clientY)
        )
      );
    };

    const handlePointerLeave = () => {
      schedulePosition(null);
    };

    hostElement.addEventListener("pointermove", handlePointerMove, true);
    hostElement.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      hostElement.removeEventListener("pointermove", handlePointerMove, true);
      hostElement.removeEventListener("pointerleave", handlePointerLeave);

      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [hostElement]);

  const point =
    position && editor.viewerRef
      ? {
          x: viewportX + position.x / zoom,
          y: viewportY + position.y / zoom,
        }
      : null;
  const disabled = Boolean(
    targetRevision &&
      point &&
      isRasterTool(activeTool) &&
      !resizeAnchor &&
      !editor.currentTool.hasActiveSession?.() &&
      !editor.canPaintAt(point, activeTool)
  );
  const enabled = Boolean(
    position && brushSize && hasBrushCursor(activeTool) && !disabled
  );

  useLayoutEffect(() => {
    if (!hostElement) {
      return;
    }

    if (disabled) {
      hostElement.dataset.rasterCursorDisabled = "true";
    } else {
      delete hostElement.dataset.rasterCursorDisabled;
    }

    if (enabled) {
      hostElement.dataset.rasterCursorEnabled = "true";
    } else {
      delete hostElement.dataset.rasterCursorEnabled;
    }

    return () => {
      delete hostElement.dataset.rasterCursorDisabled;
      delete hostElement.dataset.rasterCursorEnabled;
    };
  }, [disabled, enabled, hostElement]);

  if (!enabled) {
    return null;
  }

  const size = Math.max(2, (brushSize ?? 0) * zoom);
  // A Ctrl+Option resize drag pins the preview to where it started.
  const center = resizeAnchor
    ? {
        x: (resizeAnchor.x - viewportX) * zoom,
        y: (resizeAnchor.y - viewportY) * zoom,
      }
    : position;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-40 rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.75),0_0_3px_rgba(0,0,0,0.35)]"
      data-raster-target="enabled"
      data-testid="brush-cursor"
      style={{
        height: size,
        transform: `translate(${center.x}px, ${center.y}px) translate(-50%, -50%)`,
        width: size,
      }}
    />
  );
};

const useLiveViewportPresentation = (editor: ReturnType<typeof useEditor>) => {
  useSyncExternalStore(
    useCallback(
      (listener) => editor.subscribeViewportPresentation(listener),
      [editor]
    ),
    useCallback(() => editor.getViewportPresentationRevision(), [editor]),
    () => 0
  );

  return editor.viewport;
};
