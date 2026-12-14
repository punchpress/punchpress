import type {
  VectorCornerDragSession,
  VectorPathPoint,
} from "@punchpress/engine/vector-path";
import {
  useCallback,
  useState,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorPathEditingPreviewSurfaceValue } from "../../../../editor-react/use-editor-path-editing-preview-surface-value";
import { useEditorPenPreviewRevision } from "../../../../editor-react/use-editor-pen-preview-revision";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { useVectorPaperSession } from "../../../../editor-react/use-vector-paper-session";
import { CanvasAnchorGhost } from "../visuals/anchor-ghost";
import { CanvasMultiVectorEditor } from "./multi-vector-editor";
import { VectorCornerRadiusHandles } from "./vector-corner-radius-handle";
import { createVectorPaperSessionHost } from "./vector-path-host";
import { getVectorPathOverlayRenderState } from "./vector-path-scene-selectors";

export interface CanvasVectorEditorProps {
  viewportRevision: number;
}

export const CanvasVectorEditor = ({
  viewportRevision,
}: CanvasVectorEditorProps) => {
  const editor = useEditor();
  const [hoveredCornerHandlePoint, setHoveredCornerHandlePoint] =
    useState<VectorPathPoint | null>(null);
  const [activeDragSession, setActiveDragSession] =
    useState<VectorCornerDragSession | null>(null);
  const activeTool = useEditorValue((_, state) => state.activeTool);
  useEditorPenPreviewRevision(activeTool === "pen");
  const penDirectSelectionModifierPressed = useEditorValue(
    (_, state) => state.penDirectSelectionModifierPressed
  );
  const spacePressed = useEditorValue((_, state) => state.spacePressed);
  const overlayState = useEditorPathEditingPreviewSurfaceValue(
    (currentEditor) => {
      return currentEditor.nodes.getVectorPathOverlayState();
    }
  );
  const {
    isPanning,
    isPathEditing,
    isPenDirectSelectionMode,
    isPenToolActive,
    node,
    nodeId,
    scene,
    transformTargetStyle,
  } = getVectorPathOverlayRenderState({
    activeDragSession,
    activeTool,
    editor,
    hoveredCornerHandlePoint,
    overlayState,
    penDirectSelectionModifierPressed,
    spacePressed,
  });

  const forwardWheelToCanvasSurface = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      const surface = editor.hostRef?.querySelector(".canvas-surface");

      if (!surface) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      surface.dispatchEvent(
        new WheelEvent("wheel", {
          altKey: event.altKey,
          bubbles: true,
          cancelable: true,
          clientX: event.clientX,
          clientY: event.clientY,
          ctrlKey: event.ctrlKey,
          deltaMode: event.deltaMode,
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          deltaZ: event.deltaZ,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
        })
      );
    },
    [editor]
  );

  const transformTargetRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (!(element && nodeId && isPathEditing)) {
        return;
      }

      editor.nodes.registerTransformElement(nodeId, element);
      editor.onViewportChange?.();

      return () => {
        if (editor.nodes.getTransformElement(nodeId) === element) {
          editor.nodes.registerTransformElement(nodeId, null);
          editor.onViewportChange?.();
        }
      };
    },
    [editor, isPathEditing, nodeId]
  );

  const createHost = useCallback(
    (canvas: HTMLCanvasElement) => createVectorPaperSessionHost(canvas, editor),
    [editor]
  );

  const handleExitPathEditing = useCallback(() => {
    if (editor.tools.active === "node") {
      editor.tools.setActive("pointer");
      return;
    }

    editor.tools.pathEditing.stop();
  }, [editor]);

  const paperCanvasRef = useVectorPaperSession({
    createHost,
    editor,
    nodeId,
    onExitPathEditing: handleExitPathEditing,
    scene,
  });

  if (!(overlayState && isPathEditing && node)) {
    return null;
  }

  return (
    <div
      className={`absolute inset-0 z-20 ${isPanning || (isPenToolActive && !isPenDirectSelectionMode) ? "pointer-events-none" : ""}`}
      data-viewport-revision={viewportRevision}
      onWheelCapture={isPanning ? undefined : forwardWheelToCanvasSurface}
    >
      {transformTargetStyle ? (
        <div
          className="canvas-vector-path-target pointer-events-none absolute"
          data-node-id={node.id}
          ref={transformTargetRef}
          style={transformTargetStyle}
        />
      ) : null}

      <canvas
        className="canvas-vector-paper absolute inset-0 h-full w-full"
        ref={paperCanvasRef}
      />

      <CanvasAnchorGhost
        matrix={scene?.matrix || null}
        penHover={
          isPenToolActive && !isPenDirectSelectionMode
            ? scene?.penHover || null
            : null
        }
      />

      {isPenToolActive ? null : (
        <VectorCornerRadiusHandles
          activeDragSession={activeDragSession}
          contours={scene?.contours || null}
          editor={editor}
          hoveredPoint={scene?.hoveredCornerHandlePoint || null}
          matrix={scene?.matrix || null}
          nodeId={node.id}
          onDragStateChange={setActiveDragSession}
          onHoverChange={setHoveredCornerHandlePoint}
          selectedPoints={scene?.selectedPoints || []}
        />
      )}
    </div>
  );
};

export { CanvasMultiVectorEditor };
