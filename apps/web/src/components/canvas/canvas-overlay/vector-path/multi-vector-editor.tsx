import type { Editor } from "@punchpress/engine";
import type {
  VectorPaperSessionScene,
  VectorPoint2D,
} from "@punchpress/engine/vector-path";
import type { NodeDocument } from "@punchpress/punch-schema";
import { useCallback, useRef, useState } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorPathEditingPreviewSurfaceValue } from "../../../../editor-react/use-editor-path-editing-preview-surface-value";
import { useVectorPaperSession } from "../../../../editor-react/use-vector-paper-session";
import { useWindowEvent } from "../../../../platform/use-window-event";
import { createVectorPaperSessionHost } from "./vector-path-host";
import {
  getActiveMultiPathNodeId,
  getNodeMultiPathScene,
  type MultiVectorPathOverlayEntry,
} from "./vector-path-scene-selectors";

interface MultiVectorPathCanvasProps {
  active: boolean;
  editor: Editor;
  node: NodeDocument;
  scene: VectorPaperSessionScene;
  viewportRevision: number;
}

const MultiVectorPathCanvas = ({
  active,
  editor,
  node,
  scene,
  viewportRevision,
}: MultiVectorPathCanvasProps) => {
  const createHost = useCallback(
    (canvas: HTMLCanvasElement) => createVectorPaperSessionHost(canvas, editor),
    [editor]
  );
  const handleExitPathEditing = useCallback(() => {
    editor.selection.clear();
  }, [editor]);
  const canvasRef = useVectorPaperSession({
    createHost,
    editor,
    nodeId: node.id,
    onExitPathEditing: handleExitPathEditing,
    scene,
    syncPathSelection: false,
  });

  return (
    <canvas
      className="canvas-vector-paper canvas-multi-vector-paper absolute inset-0 h-full w-full"
      data-active={active ? "true" : "false"}
      data-node-id={node.id}
      data-viewport-revision={viewportRevision}
      ref={canvasRef}
      style={{ pointerEvents: active ? "auto" : "none" }}
    />
  );
};

export interface CanvasMultiVectorEditorProps {
  viewportRevision: number;
}

export const CanvasMultiVectorEditor = ({
  viewportRevision,
}: CanvasMultiVectorEditorProps) => {
  const editor = useEditor();
  const [, setActiveNodeRevision] = useState(0);
  const lastClientPointRef = useRef<VectorPoint2D | null>(null);
  const renderedActiveNodeIdRef = useRef<string | null>(null);
  const overlayStates = useEditorPathEditingPreviewSurfaceValue(
    (currentEditor, state) => {
      if (
        state.activeTool !== "node" ||
        state.editingNodeId ||
        state.pathEditingNodeId ||
        state.isTextPathPositioning
      ) {
        return [] as MultiVectorPathOverlayEntry[];
      }

      return state.selectedNodeIds
        .map((nodeId) =>
          getNodeMultiPathScene({
            activeTool: state.activeTool,
            editor: currentEditor,
            nodeId,
            spacePressed: state.spacePressed,
          })
        )
        .filter(
          (entry): entry is MultiVectorPathOverlayEntry => entry !== null
        );
    }
  );

  const activeNodeId =
    overlayStates.length > 0
      ? getActiveMultiPathNodeId(
          editor,
          overlayStates,
          lastClientPointRef.current
        )
      : null;
  renderedActiveNodeIdRef.current = activeNodeId;

  useWindowEvent("pointermove", (event) => {
    const clientPoint = { x: event.clientX, y: event.clientY };
    lastClientPointRef.current = clientPoint;

    if (overlayStates.length === 0) {
      return;
    }

    const nextActiveNodeId = getActiveMultiPathNodeId(
      editor,
      overlayStates,
      clientPoint
    );

    if (nextActiveNodeId !== renderedActiveNodeIdRef.current) {
      setActiveNodeRevision((value) => value + 1);
    }
  });

  if (overlayStates.length === 0) {
    return null;
  }

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-viewport-revision={viewportRevision}
    >
      {overlayStates.map((overlayState) => {
        return (
          <MultiVectorPathCanvas
            active={activeNodeId === overlayState.node.id}
            editor={editor}
            key={overlayState.node.id}
            node={overlayState.node}
            scene={overlayState.scene}
            viewportRevision={viewportRevision}
          />
        );
      })}
    </div>
  );
};
