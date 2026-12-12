import type { Editor } from "@punchpress/engine";
import { useCallback } from "react";
import { useEditor } from "./use-editor";
import { useEditorSignalValue } from "./use-value";

export interface ScreenBounds {
  height: number;
  left: number;
  top: number;
  width: number;
}

// The selection's rect in container pixels, live while panning, zooming, and
// dragging. Null with no selection or before the canvas lays out.
export const useSelectionScreenBounds = (): ScreenBounds | null => {
  const editor = useEditor();
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribeChange = editor.subscribe(listener);
      const unsubscribeDrag = editor.subscribeSelectionDragPreview(listener);

      return () => {
        unsubscribeChange();
        unsubscribeDrag();
      };
    },
    [editor]
  );

  return useEditorSignalValue(
    editor,
    subscribe,
    () => readSelectionScreenBounds(editor),
    isSameBounds
  );
};

const readSelectionScreenBounds = (editor: Editor): ScreenBounds | null => {
  const bounds =
    editor.selectedNodeIds.length > 0
      ? editor.getSelectionPreviewBounds()
      : null;
  const host = editor.hostRef;
  const container = editor.getContainer();
  const viewer = editor.viewerRef;

  if (!(bounds && host && container && viewer && editor.zoom > 0)) {
    return null;
  }

  const scrollLeft = viewer.getScrollLeft?.();
  const scrollTop = viewer.getScrollTop?.();

  if (!(Number.isFinite(scrollLeft) && Number.isFinite(scrollTop))) {
    return null;
  }

  const hostRect = host.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();

  return {
    height: bounds.height * editor.zoom,
    left:
      hostRect.left -
      containerRect.left +
      (bounds.minX - scrollLeft) * editor.zoom,
    top:
      hostRect.top -
      containerRect.top +
      (bounds.minY - scrollTop) * editor.zoom,
    width: bounds.width * editor.zoom,
  };
};

const isSameBounds = (
  left: ScreenBounds | null,
  right: ScreenBounds | null
) => {
  return (
    left === right ||
    Boolean(
      left &&
      right &&
      left.left === right.left &&
      left.top === right.top &&
      left.width === right.width &&
      left.height === right.height
    )
  );
};
