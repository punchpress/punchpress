import { COMMENTS_LANE, type PunchRecord } from "@punchpress/punch-schema";
import type { RecordsDiff } from "@punchpress/store";
import type { CommentUiState } from "../../document";
import type { Editor } from "../../editor";
import { getLiveCommentThreads } from "./comment-store";

export { type CommentUiState, INITIAL_COMMENT_UI } from "../../document";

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
      editor.nodes.isEffectivelyVisible(anchor.shapeId))
  );
};
