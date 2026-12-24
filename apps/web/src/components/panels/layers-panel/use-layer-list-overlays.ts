import { useCallback, useRef, useState } from "react";
import { useAppliedValue } from "@/editor-react/use-applied-value";
import { useEditor } from "@/editor-react/use-editor";
import { useUnmount } from "@/platform/use-unmount";
import { useWindowEvent } from "@/platform/use-window-event";
import { getFocusParentId } from "./layer-activation";
import type { LayerPreviewState } from "./layer-list-overlays";

const THUMBNAIL_PREVIEW_DELAY_MS = 550;

export const useLayerListOverlays = ({
  layerViewportHeight,
  offsets,
  open,
  rowIndexById,
  scrollTopRef,
}: {
  layerViewportHeight: number;
  offsets: number[];
  open: boolean;
  rowIndexById: ReadonlyMap<string, number>;
  scrollTopRef: React.RefObject<number>;
}) => {
  const editor = useEditor();
  const previewTimerRef = useRef<number | null>(null);
  const pendingContextNodeIdRef = useRef<string | null>(null);

  const [inspectorId, setInspectorId] = useState<string | null>(null);
  const [contextMenuNodeId, setContextMenuNodeId] = useState<string | null>(
    null
  );
  const [renamingNodeId, setRenamingNodeId] = useState<string | null>(null);
  const [preview, setPreview] = useState<LayerPreviewState | null>(null);

  const clearPreview = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreview((current) => (current === null ? current : null));
  }, []);

  const onPreviewHover = useCallback(
    (nodeId: string, anchor: HTMLElement | null) => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      if (!anchor) return;
      previewTimerRef.current = window.setTimeout(() => {
        previewTimerRef.current = null;
        setPreview({ anchor, nodeId });
      }, THUMBNAIL_PREVIEW_DELAY_MS);
    },
    []
  );

  const onPreviewLeave = useCallback((nodeId: string) => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreview((current) => (current?.nodeId === nodeId ? null : current));
  }, []);

  useUnmount(clearPreview);

  useWindowEvent(
    "pointerdown",
    (event) => {
      if (
        inspectorId &&
        event.target instanceof Element &&
        event.target.closest(".canvas-surface, .canvas-moveable")
      ) {
        setInspectorId(null);
      }
    },
    true
  );

  const checkInspectorVisibility = useCallback(
    (scrollTop: number) => {
      if (inspectorId === null) return;
      const index = rowIndexById.get(inspectorId);
      if (index === undefined) {
        setInspectorId(null);
        return;
      }
      const center = (offsets[index] + offsets[index + 1]) / 2 - scrollTop;
      if (!open || center < 0 || center > layerViewportHeight) {
        setInspectorId(null);
      }
    },
    [inspectorId, rowIndexById, offsets, open, layerViewportHeight]
  );

  useAppliedValue(checkInspectorVisibility, (check) => {
    check(scrollTopRef.current);
  });

  const handleContextMenuCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target;
      const rowEl =
        target instanceof Element
          ? target.closest<HTMLElement>("[data-layer-row-id]")
          : null;
      const nodeId = rowEl?.dataset.layerRowId ?? null;

      if (!nodeId || editor.nodes.isLocked(nodeId)) {
        pendingContextNodeIdRef.current = null;
        setContextMenuNodeId(null);
        return;
      }

      if (!editor.selection.isSelected(nodeId)) {
        const node = editor.nodes.get(nodeId);
        if (node) {
          editor.selection.setFocusedGroup(getFocusParentId(node.parentId));
          editor.selection.select(nodeId);
        }
      }

      pendingContextNodeIdRef.current = nodeId;
      setContextMenuNodeId(nodeId);
    },
    [editor]
  );

  const handleContextMenuOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) {
      pendingContextNodeIdRef.current = null;
      setContextMenuNodeId(null);
      return;
    }

    if (pendingContextNodeIdRef.current) {
      setContextMenuNodeId(pendingContextNodeIdRef.current);
    }
  }, []);

  const handleStartContextRename = useCallback(() => {
    const targetId = contextMenuNodeId;
    if (!targetId) return;
    window.requestAnimationFrame(() => {
      setRenamingNodeId(targetId);
    });
  }, [contextMenuNodeId]);

  const onViewportScroll = useCallback(
    (nextScrollTop: number) => {
      scrollTopRef.current = nextScrollTop;
      clearPreview();
      checkInspectorVisibility(nextScrollTop);
    },
    [checkInspectorVisibility, clearPreview, scrollTopRef]
  );

  return {
    clearPreview,
    contextMenuNodeId,
    handleContextMenuCapture,
    handleContextMenuOpenChange,
    handleStartContextRename,
    inspectorId,
    onPreviewHover,
    onPreviewLeave,
    onViewportScroll,
    preview,
    renamingNodeId,
    setInspectorId,
    setRenamingNodeId,
  };
};
