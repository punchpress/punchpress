import type { Editor, ToolId } from "@punchpress/engine";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useLiveViewportPresentation } from "../../editor-react/use-editor-viewport-presentation";
import { useTargetEvent } from "../../platform/use-target-event";
import { getCachedHostRect } from "./canvas-client-point";

interface BrushCursorPosition {
  x: number;
  y: number;
}

const isRasterTool = (toolId: string) => {
  return toolId === "brush" || toolId === "eraser";
};

const hasBrushCursor = (toolId: string) => {
  return isRasterTool(toolId) || toolId === "quickSelection";
};

const getBrushCursorSize = (editor: Editor, toolId: ToolId): number | null => {
  return toolId === "quickSelection"
    ? editor.tools.selectionToolSettings.quickSelectionSize
    : (editor.tools.getBrushSettings(toolId)?.size ?? null);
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

const getActiveTargetRevision = (
  editor: Editor,
  state: ReturnType<Editor["getState"]>
) => {
  const parts: string[] = [
    state.activeLayerId || "",
    state.selectedNodeIds.join(","),
  ];
  let currentId = state.activeLayerId;

  while (currentId && currentId !== "root") {
    const node = editor.nodes.get(currentId);

    if (!node) {
      break;
    }

    const locked = "locked" in node ? (node.locked ?? "") : "";
    const hasMask = "mask" in node && Boolean(node.mask);

    parts.push(`${node.id}:${node.type}:${node.visible}:${locked}:${hasMask}`);
    currentId = node.parentId;
  }

  return parts.join("|");
};

interface BrushCursorProps {
  hostElement: HTMLDivElement | null;
  restingPointerRef: { current: PointerEvent | null };
}

export const CanvasBrushCursor = ({
  hostElement,
}: {
  hostElement: HTMLDivElement | null;
}) => {
  const isActive = useEditorSurfaceValue(
    (e, state) =>
      !e.pixelSelection.paint.sampling &&
      !e.pixelSelection.edit.active &&
      hasBrushCursor(state.activeTool)
  );
  const restingPointerRef = useRef<PointerEvent | null>(null);

  useTargetEvent(
    hostElement,
    "pointermove",
    (event) => {
      restingPointerRef.current = event;
    },
    true
  );
  useTargetEvent(hostElement, "pointerleave", () => {
    restingPointerRef.current = null;
  });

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
        brushSize: getBrushCursorSize(editor, state.activeTool as ToolId),
        resizeAnchor: state.brushResizeAnchor,
        targetRevision: getActiveTargetRevision(editor, state),
      };
    });
  const cursor = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"hidden" | "disabled" | "enabled">("hidden");

  const updateCursor = useCallback(
    (position: BrushCursorPosition | null) => {
      if (!position || !brushSize || !hasBrushCursor(activeTool)) {
        setMode("hidden");
        return;
      }
      if (
        targetRevision &&
        editor.viewerRef &&
        isRasterTool(activeTool) &&
        !resizeAnchor &&
        !editor.tools.current.hasActiveSession?.() &&
        !editor.raster.canPaintAt(
          {
            x: viewportX + position.x / zoom,
            y: viewportY + position.y / zoom,
          },
          activeTool
        )
      ) {
        setMode("disabled");
        return;
      }
      const center = resizeAnchor
        ? {
            x: (resizeAnchor.x - viewportX) * zoom,
            y: (resizeAnchor.y - viewportY) * zoom,
          }
        : position;
      if (cursor.current) {
        cursor.current.style.transform = `translate(${center.x}px, ${center.y}px) translate(-50%, -50%)`;
      }
      setMode("enabled");
    },
    [
      activeTool,
      brushSize,
      editor,
      resizeAnchor,
      targetRevision,
      viewportX,
      viewportY,
      zoom,
    ]
  );

  useTargetEvent(
    hostElement,
    "pointermove",
    (event) => {
      if (!hostElement) return;
      const target = isBrushCursorTarget(event.target)
        ? event.target
        : document.elementFromPoint(event.clientX, event.clientY);
      updateCursor(getBrushCursorPosition(hostElement, event, target));
    },
    true
  );
  useTargetEvent(hostElement, "pointerleave", () => updateCursor(null));

  useLayoutEffect(() => {
    const event = restingPointerRef.current;
    updateCursor(
      event && hostElement
        ? getBrushCursorPosition(
            hostElement,
            event,
            document.elementFromPoint(event.clientX, event.clientY)
          )
        : null
    );
  }, [hostElement, restingPointerRef, updateCursor]);

  useLayoutEffect(() => {
    if (!hostElement) {
      return;
    }

    if (mode === "disabled") {
      hostElement.dataset.rasterCursorDisabled = "true";
    } else {
      delete hostElement.dataset.rasterCursorDisabled;
    }

    if (mode === "enabled") {
      hostElement.dataset.rasterCursorEnabled = "true";
    } else {
      delete hostElement.dataset.rasterCursorEnabled;
    }

    return () => {
      delete hostElement.dataset.rasterCursorDisabled;
      delete hostElement.dataset.rasterCursorEnabled;
    };
  }, [hostElement, mode]);

  const size = Math.max(2, (brushSize ?? 0) * zoom);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-40 rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.75),0_0_3px_rgba(0,0,0,0.35)]"
      ref={cursor}
      hidden={mode !== "enabled"}
      data-raster-target={mode}
      data-testid="brush-cursor"
      style={{
        height: size,
        width: size,
      }}
    />
  );
};
