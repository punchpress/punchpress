import type { CommentPin, Editor } from "@punchpress/engine";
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

export const useCommentPins = (): HostPin[] => {
  const editor = useEditor();
  useEditorValue(selectPinInputs);
  useEditorViewportValue(getCameraKey);
  useEditorSelectionDragPreviewValue(getDragRevision);

  return editor.collaboration.getCommentPins().flatMap((pin) => {
    const host = toHostPoint(editor, pin);
    return host ? [{ ...pin, ...host }] : [];
  });
};

export const useCommentRevision = () => useEditorValue(selectCommentRevision);

export const useAnchorHostPoint = (
  anchor: CommentAnchor | null | undefined
) => {
  const editor = useEditor();
  useEditorViewportValue(getCameraKey);
  const point = anchor
    ? editor.collaboration.getCommentAnchorPoint(anchor)
    : null;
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

const hasComments = (editor: Editor) => {
  return editor.collaboration.getCommentPins().length > 0;
};

const getCameraKey = (editor: Editor) => {
  if (!hasComments(editor)) {
    return "";
  }

  const viewer = editor.viewerRef;
  return `${editor.viewport.zoom}:${viewer?.getScrollLeft?.()}:${viewer?.getScrollTop?.()}`;
};

const getDragRevision = (editor: Editor) =>
  hasComments(editor) ? editor.selection.preview.getDragRevision() : 0;
