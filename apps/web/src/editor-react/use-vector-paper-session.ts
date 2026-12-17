import type { Editor } from "@punchpress/engine";
import {
  createVectorPaperSession,
  type VectorPaperSessionHandle,
  type VectorPaperSessionHost,
  type VectorPaperSessionScene,
  type VectorPaperSessionSyncOptions,
} from "@punchpress/engine/vector-path";
import type { VectorContourDocument } from "@punchpress/punch-schema";
import { useCallback, useEffect, useRef } from "react";
import { onCanvasInterruption } from "./canvas-interruption";

const toPersistentSyncOptions = (
  options?: VectorPaperSessionSyncOptions
): Omit<VectorPaperSessionSyncOptions, "transient"> | undefined => {
  if (!options) {
    return undefined;
  }

  return {
    pinnedLocalPoint: options.pinnedLocalPoint,
    pinnedWorldPoint: options.pinnedWorldPoint,
  };
};

export interface UseVectorPaperSessionOptions {
  createHost: (canvas: HTMLCanvasElement) => VectorPaperSessionHost;
  editor: Editor;
  nodeId: string | null;
  onExitPathEditing: () => void;
  scene: VectorPaperSessionScene | null;
  syncPathSelection?: boolean;
}

export const useVectorPaperSession = ({
  createHost,
  editor,
  nodeId,
  onExitPathEditing,
  scene,
  syncPathSelection = true,
}: UseVectorPaperSessionOptions) => {
  const sessionRef = useRef<VectorPaperSessionHandle | null>(null);
  const sceneRef = useRef<VectorPaperSessionScene | null>(scene);
  const createHostRef = useRef(createHost);
  const onExitPathEditingRef = useRef(onExitPathEditing);

  sceneRef.current = scene;
  createHostRef.current = createHost;
  onExitPathEditingRef.current = onExitPathEditing;

  const canvasRef = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!(canvas && nodeId)) {
        return;
      }

      const session = createVectorPaperSession({
        canvas,
        editor,
        host: createHostRef.current(canvas),
        nodeId,
        onChange: (
          contours: VectorContourDocument[],
          options?: VectorPaperSessionSyncOptions
        ) => {
          if (options?.transient) {
            editor.tools.pathEditing.setPreview(
              nodeId,
              contours,
              toPersistentSyncOptions(options)
            );
            return;
          }

          editor.document.paths.updateEditable(
            nodeId,
            contours,
            toPersistentSyncOptions(options)
          );
          editor.tools.pathEditing.clearPreview(nodeId);
        },
        onExitPathEditing: () => {
          onExitPathEditingRef.current();
        },
        syncPathSelection,
      });

      sessionRef.current = session;
      session.render(sceneRef.current);

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || !session.cancelDrag()) return;
        event.preventDefault();
        event.stopPropagation();
      };
      const unsubscribe = onCanvasInterruption(session.cancelDrag);
      canvas.addEventListener("pointercancel", session.cancelDrag, true);
      window.addEventListener("keydown", onKeyDown, true);
      return () => {
        unsubscribe();
        canvas.removeEventListener("pointercancel", session.cancelDrag, true);
        window.removeEventListener("keydown", onKeyDown, true);
        session.destroy();
        sessionRef.current = null;
      };
    },
    [editor, nodeId, syncPathSelection]
  );

  useEffect(() => {
    sessionRef.current?.render(scene);
  }, [scene]);

  return canvasRef;
};
