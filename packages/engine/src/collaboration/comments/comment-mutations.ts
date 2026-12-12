import {
  type CommentAnchor,
  CommentRecordType,
  type CommentThreadRecord,
  CommentThreadRecordType,
  type CommentWork,
  DEFAULT_PAGE_ID,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createId } from "../../nodes/text/model";
import {
  getComment,
  getCommentThread,
  getNextThreadNumber,
  getThreadComments,
  isAgentAuthorId,
} from "./comment-store";

export interface CommentBody {
  authorId: string;
  body: string;
  meta?: Record<string, unknown>;
}

export const postThread = (
  editor: Editor,
  anchor: CommentAnchor,
  { authorId, body, meta = {} }: CommentBody
) => {
  const createdAt = Date.now();
  const thread = CommentThreadRecordType.create({
    anchor,
    createdAt,
    createdBy: authorId,
    id: `comment-thread:${createId()}`,
    number: getNextThreadNumber(editor),
    pageId: DEFAULT_PAGE_ID,
  });

  editor.store.put([
    thread,
    createCommentRecord(thread.id, { authorId, body, meta }),
  ]);

  return thread.id;
};

export const replyToThread = (
  editor: Editor,
  threadId: string,
  { authorId, body, meta = {} }: CommentBody
) => {
  return editor.store.atomic(() => {
    const thread = getCommentThread(editor, threadId);

    if (!thread || thread.isDeleted) {
      return null;
    }

    const latest = getThreadComments(editor, thread.id).at(-1);
    const comment = {
      ...createCommentRecord(thread.id, { authorId, body, meta }),
      createdAt: Math.max(Date.now(), (latest?.createdAt ?? 0) + 1),
    };
    const reopensWork =
      thread.work?.status === "fixed" && !isAgentAuthorId(authorId);

    editor.store.put(
      reopensWork ? [{ ...thread, work: null }, comment] : [comment]
    );
    return comment.id;
  });
};

export const editComment = (
  editor: Editor,
  commentId: string,
  body: string
) => {
  editor.store.atomic(() => {
    const current = getComment(editor, commentId);

    if (current && !current.isDeleted) {
      editor.store.put([{ ...current, body, editedAt: Date.now() }]);
    }
  });
};

export const resolveThread = (editor: Editor, threadId: string, by: string) => {
  updateThread(editor, threadId, (thread) => ({
    ...thread,
    resolved: { at: Date.now(), by },
  }));
};

export const reopenThread = (editor: Editor, threadId: string) => {
  updateThread(editor, threadId, (thread) => ({
    ...thread,
    resolved: null,
    work: null,
  }));
};

export const setThreadWork = (
  editor: Editor,
  threadId: string,
  status: CommentWork["status"] | null,
  by: string
) => {
  updateThread(editor, threadId, (thread) => ({
    ...thread,
    work: status ? { at: Date.now(), by, status } : null,
  }));
};

export const moveThread = (
  editor: Editor,
  threadId: string,
  anchor: CommentAnchor
) => {
  updateThread(editor, threadId, (thread) => ({ ...thread, anchor }));
};

export const deleteThread = (editor: Editor, threadId: string) => {
  updateThread(editor, threadId, (thread) => ({ ...thread, isDeleted: true }));
};

export const deleteComment = (editor: Editor, commentId: string) => {
  editor.store.atomic(() => {
    const current = getComment(editor, commentId);

    if (!current || current.isDeleted) {
      return;
    }

    const isLast = getThreadComments(editor, current.threadId).length <= 1;
    const thread = getCommentThread(editor, current.threadId);
    editor.store.put([{ ...current, isDeleted: true }]);

    if (isLast && thread && !thread.isDeleted) {
      editor.store.put([{ ...thread, isDeleted: true }]);
    }
  });
};

const updateThread = (
  editor: Editor,
  threadId: string,
  update: (thread: CommentThreadRecord) => CommentThreadRecord
) => {
  editor.store.atomic(() => {
    const current = getCommentThread(editor, threadId);

    if (current && !current.isDeleted) {
      editor.store.put([update(current)]);
    }
  });
};

const createCommentRecord = (
  threadId: string,
  { authorId, body, meta = {} }: CommentBody
) => {
  return CommentRecordType.create({
    authorId,
    body,
    createdAt: Date.now(),
    id: `comment:${createId()}`,
    meta,
    pageId: DEFAULT_PAGE_ID,
    threadId,
  });
};
