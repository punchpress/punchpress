import {
  type CommentPin,
  type Editor,
  getCommentAnchorPoint,
} from "@punchpress/engine";
import type { CommentAnchor } from "@punchpress/punch-schema";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSelectionDragPreviewValue } from "../../../editor-react/use-editor-selection-drag-preview-value";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
import { getHostRectFromCanvasBounds } from "../canvas-overlay/canvas-overlay-geometry";

export interface HostPin extends CommentPin {
  left: number;
  top: number;
}

// Pins in host (screen) coordinates. They move with comment records (the
// comment UI revision), the layers they sit on, live drags and the camera.
export const useCommentPins = (): HostPin[] => {
  const editor = useEditor();
  useEditorValue(selectPinInputs);
  useEditorViewportValue(getCameraKey);
  useEditorSelectionDragPreviewValue(getDragRevision);

  return editor.getCommentPins().flatMap((pin) => {
    const host = toHostPoint(editor, pin);
    return host ? [{ ...pin, ...host }] : [];
  });
};

// Re-renders when any comment record changes, and only then.
export const useCommentRevision = () => useEditorValue(selectCommentRevision);

export const useAnchorHostPoint = (
  anchor: CommentAnchor | null | undefined
) => {
  const editor = useEditor();
  useEditorViewportValue(getCameraKey);
  const point = anchor ? getCommentAnchorPoint(editor, anchor) : null;
  return point ? toHostPoint(editor, point) : null;
};

export const toHostPoint = (
  editor: Editor,
  point: { x: number; y: number }
) => {
  const rect = getHostRectFromCanvasBounds(editor, {
    height: 0,
    minX: point.x,
    minY: point.y,
    width: 0,
  });

  return rect ? { left: rect.left, top: rect.top } : null;
};

type EditorState = ReturnType<Editor["getState"]>;

const selectPinInputs = (_: Editor, state: EditorState) => [
  state.nodes,
  state.comments,
  state.fontRevision,
];

const selectCommentRevision = (_: Editor, state: EditorState) =>
  state.comments.revision;

const getCameraKey = (editor: Editor) => {
  const viewer = editor.viewerRef;
  return `${editor.zoom}:${viewer?.getScrollLeft?.()}:${viewer?.getScrollTop?.()}`;
};

const getDragRevision = (editor: Editor) =>
  editor.getSelectionDragPreviewRevision();
