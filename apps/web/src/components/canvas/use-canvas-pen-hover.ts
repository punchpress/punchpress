import { type Editor, round, type ToolId } from "@punchpress/engine";
import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useRef,
} from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorPenHoverSync } from "../../editor-react/use-editor-pen-hover-sync";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { getCanvasClientPoint } from "./canvas-client-point";
import { resolveVectorPenHoverAction } from "./canvas-overlay/vector-path/pen-hover";

interface UseCanvasPenHoverOptions {
  activeTool: ToolId;
  hostRef: RefObject<HTMLDivElement | null>;
  penDirectSelectionMode: boolean;
  spacePressed: boolean;
}

// Pen hover feedback for a resting pointer: re-dispatches the last hover point
// when the pen modifiers change or the live camera moves under it.
export const useCanvasPenHover = ({
  activeTool,
  hostRef,
  penDirectSelectionMode,
  spacePressed,
}: UseCanvasPenHoverOptions) => {
  const editor = useEditor();
  const penPointTypeToggleModifierPressed = useEditorValue(
    (_, state) => state.penPointTypeToggleModifierPressed
  );
  const lastClientPointRef = useRef<{ x: number; y: number } | null>(null);

  useEditorPenHoverSync({
    activeTool,
    editor,
    onModeSync: () => {
      syncHostPenCursorMode(
        hostRef.current,
        activeTool,
        editor,
        penDirectSelectionMode
      );

      if (activeTool !== "pen") {
        lastClientPointRef.current = null;
        return;
      }

      if (penDirectSelectionMode || spacePressed) {
        editor.dispatchCanvasPointerLeave({});
        return;
      }

      const lastClientPoint = lastClientPointRef.current;

      if (!lastClientPoint) {
        return;
      }

      dispatchPenHover(editor, lastClientPoint, {
        altKey: penPointTypeToggleModifierPressed,
      });
      syncHostPenCursorMode(
        hostRef.current,
        activeTool,
        editor,
        penDirectSelectionMode
      );
    },
    onViewportPresentation: () => {
      const lastClientPoint = lastClientPointRef.current;

      if (!lastClientPoint) {
        return;
      }

      dispatchPenHover(editor, lastClientPoint, {
        altKey: editor.getState().penPointTypeToggleModifierPressed,
      });
      syncHostPenCursorMode(
        hostRef.current,
        activeTool,
        editor,
        penDirectSelectionMode
      );
    },
    penDirectSelectionMode,
    penPointTypeToggleModifierPressed,
    spacePressed,
  });

  const handlePointerLeave = useCallback(() => {
    lastClientPointRef.current = null;

    if (activeTool !== "pen") {
      return;
    }

    editor.dispatchCanvasPointerLeave({});
    syncHostPenCursorMode(
      hostRef.current,
      activeTool,
      editor,
      penDirectSelectionMode
    );
  }, [activeTool, editor, hostRef, penDirectSelectionMode]);

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (spacePressed || activeTool !== "pen" || event.buttons !== 0) {
        return;
      }

      if (penDirectSelectionMode) {
        editor.dispatchCanvasPointerLeave({ event });
        syncHostPenCursorMode(
          hostRef.current,
          activeTool,
          editor,
          penDirectSelectionMode
        );
        return;
      }

      if (!(
        event.target instanceof Element &&
        event.target.closest(
          [".canvas-surface", ".canvas-node", ".canvas-vector-paper"].join(",")
        )
      )) {
        lastClientPointRef.current = null;
        editor.dispatchCanvasPointerLeave({ event });
        return;
      }

      lastClientPointRef.current = { x: event.clientX, y: event.clientY };
      dispatchPenHover(editor, lastClientPointRef.current, event);
      syncHostPenCursorMode(
        hostRef.current,
        activeTool,
        editor,
        penDirectSelectionMode
      );
    },
    [activeTool, editor, hostRef, penDirectSelectionMode, spacePressed]
  );

  return { handlePointerLeave, handlePointerMove };
};

export const syncHostPenCursorMode = (
  host: Element | null,
  activeTool: ToolId,
  editor: Editor,
  penDirectSelectionMode: boolean
) => {
  if (!(host instanceof HTMLElement)) {
    return;
  }

  if (activeTool !== "pen" || penDirectSelectionMode) {
    delete host.dataset.penCursorMode;
    return;
  }

  const nextCursorMode = resolveVectorPenHoverAction(
    editor.getPenHoverState()
  )?.cursorMode;

  if (nextCursorMode && nextCursorMode !== "default") {
    host.dataset.penCursorMode = nextCursorMode;
    return;
  }

  delete host.dataset.penCursorMode;
};

const dispatchPenHover = (
  editor: Editor,
  clientPoint: { x: number; y: number },
  event: { altKey?: boolean; shiftKey?: boolean }
) => {
  const point = getCanvasClientPoint(editor, clientPoint.x, clientPoint.y);

  editor.dispatchCanvasPointerMove({
    event,
    point: {
      x: round(point.x, 2),
      y: round(point.y, 2),
    },
  });
};
