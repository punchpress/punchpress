import { useLayoutEffect } from "react";
import { useEditor } from "./use-editor";

export const useActiveLayer = (
  enabled: boolean,
  onActiveLayer: (nodeId: string) => void
) => {
  const editor = useEditor();

  useLayoutEffect(() => {
    if (!enabled) return;
    let lastActiveId = editor.nodes.activeLayerId;
    if (lastActiveId) {
      onActiveLayer(lastActiveId);
    }

    let cancelled = false;
    let checkQueued = false;
    const unsubscribe = editor.sessionStore.subscribe(() => {
      if (checkQueued) return;
      checkQueued = true;
      queueMicrotask(() => {
        checkQueued = false;
        if (cancelled) return;
        const nextActiveId = editor.nodes.activeLayerId;
        if (nextActiveId === lastActiveId) return;
        lastActiveId = nextActiveId;
        if (nextActiveId) {
          onActiveLayer(nextActiveId);
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [editor, enabled, onActiveLayer]);
};
