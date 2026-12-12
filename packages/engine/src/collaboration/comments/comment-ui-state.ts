import {
  type CommentAnchor,
  COMMENTS_LANE,
  type PunchRecord,
} from "@punchpress/punch-schema";
import type { RecordsDiff } from "@punchpress/store";
import type { Editor } from "../../editor";
import { getLiveCommentThreads } from "./comment-store";

export interface CommentUiState {
  openThreadId: string | null;
  pending: { anchor: CommentAnchor } | null;
  regionDraft: { h: number; w: number; x: number; y: number } | null;
  revision: number;
  showResolved: boolean;
}

export const INITIAL_COMMENT_UI: CommentUiState = {
  openThreadId: null,
  pending: null,
  regionDraft: null,
  revision: 0,
  showResolved: false,
};

export const registerCommentUiSync = (editor: Editor) => {
  return editor.store.listen(({ changes }) => {
    const state = editor.getState();
    const { openThreadId, pending, revision } = state.comments;
    const patch: Partial<CommentUiState> = {};

    if (touchesComments(editor, changes)) {
      patch.revision = revision + 1;
    }

    if (openThreadId && !isThreadShown(editor, openThreadId)) {
      patch.openThreadId = null;
    }

    const anchor = pending?.anchor;

    if (anchor?.type === "shape" && !editor.store.has(anchor.shapeId)) {
      patch.pending = null;
    }

    if (Object.keys(patch).length > 0) {
      state.setCommentUi(patch);
    }
  });
};

const touchesComments = (
  editor: Editor,
  { added, removed, updated }: RecordsDiff<PunchRecord>
) => {
  return [added, removed, updated].some((records) =>
    Object.values(records).some((entry) => {
      const record = Array.isArray(entry) ? entry[1] : entry;
      return (
        editor.store.schema.getType(record.typeName)?.lane === COMMENTS_LANE
      );
    })
  );
};

const isThreadShown = (editor: Editor, threadId: string) => {
  const anchor = getLiveCommentThreads(editor).find(
    (thread) => thread.id === threadId
  )?.anchor;

  return Boolean(
    anchor &&
    (anchor.type !== "shape" ||
      !editor.store.has(anchor.shapeId) ||
      editor.isNodeEffectivelyVisible(anchor.shapeId))
  );
};
