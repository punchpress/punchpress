import { type CommentPin, getCommentAnchorPoint } from "@punchpress/engine";
import { useSyncExternalStore } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSelectionDragPreviewValue } from "../../../editor-react/use-editor-selection-drag-preview-value";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
import { getHostRectFromCanvasBounds } from "../canvas-overlay/canvas-overlay-geometry";

export interface HostPin extends CommentPin {
  left: number;
  top: number;
}

// Pins in host (screen) coordinates. They move with comment records, the
// layers they sit on, live drags and the camera.
export const useCommentPins = (): HostPin[] => {
  const editor = useEditor();
  useCommentRecords();
  useEditorValue(selectPinInputs);
  useEditorViewportValue(getCameraKey);
  useEditorSelectionDragPreviewValue(getDragRevision);

  return editor.getCommentPins().flatMap((pin) => {
    const host = toHostPoint(editor, pin);
    return host ? [{ ...pin, ...host }] : [];
  });
};

export const useCommentRecords = () => {
  const editor = useEditor();

  return useSyncExternalStore(
    (listener) => editor.store.listen(listener),
    () => editor.store.getRecords()
  );
};

export const useAnchorHostPoint = (anchor) => {
  const editor = useEditor();
  useEditorViewportValue(getCameraKey);
  const point = anchor ? getCommentAnchorPoint(editor, anchor) : null;
  return point ? toHostPoint(editor, point) : null;
};

export const toHostPoint = (editor, point: { x: number; y: number }) => {
  const rect = getHostRectFromCanvasBounds(editor, {
    height: 0,
    minX: point.x,
    minY: point.y,
    width: 0,
  });

  return rect ? { left: rect.left, top: rect.top } : null;
};

const selectPinInputs = (_, state) => [
  state.nodes,
  state.comments,
  state.fontRevision,
];

const getCameraKey = (editor) => {
  const viewer = editor.viewerRef;
  return `${editor.zoom}:${viewer?.getScrollLeft?.()}:${viewer?.getScrollTop?.()}`;
};

const getDragRevision = (editor) => editor.getSelectionDragPreviewRevision();
