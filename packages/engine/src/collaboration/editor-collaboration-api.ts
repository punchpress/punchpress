import type {
  CommentAnchor,
  CommentRecord,
  CommentThreadRecord,
  CommentWork,
  InstancePresenceRecord,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getCollaborators, isCursorInViewport } from "./collaborators";
import { getAnchorPinPoint } from "./comments/anchor-geometry";
import * as commentMutations from "./comments/comment-mutations";
import { type CommentPin, getCommentPins } from "./comments/comment-pins";
import {
  type CommentThreadStatus,
  getCommentAuthorName,
  getLiveCommentThreads,
  getThreadComments,
  getThreadStatus,
  isAgentAuthorId,
} from "./comments/comment-store";
import { type PointerPoint, setPointer, subscribePointer } from "./pointer";

export interface EditorCollaborationApi {
  closeComments(): void;
  deleteComment(commentId: string): void;
  deleteThread(threadId: string): void;
  editComment(commentId: string, body: string): void;
  getCollaborators(): InstancePresenceRecord[];
  getCommentAnchorPoint(anchor: CommentAnchor): { x: number; y: number } | null;
  getCommentAuthorName(comment: CommentRecord): string;
  getCommentPins(): CommentPin[];
  getCommentThreads(status?: CommentThreadStatus): CommentThreadRecord[];
  getThreadComments(threadId: string): CommentRecord[];
  isAgentAuthorId(authorId: string): boolean;
  isCursorInViewport(cursor: { x: number; y: number }): boolean;
  moveThread(threadId: string, anchor: CommentAnchor): void;
  openThread(threadId: string | null): void;
  readonly pointer: PointerPoint | null;
  postComment(
    target: CommentAnchor | { threadId: string },
    body: string,
    authorId?: string
  ): string | null;
  reopenThread(threadId: string): void;
  resolveThread(threadId: string): void;
  setPointer(point: PointerPoint | null): void;
  setRasterCheckpoints(enabled: boolean, options?: { idleMs?: number }): void;
  setShowResolvedComments(showResolved: boolean): void;
  setThreadWork(
    threadId: string,
    status: CommentWork["status"] | null,
    by?: string
  ): void;
  startComment(anchor: CommentAnchor): void;
  subscribePointer(listener: () => void): () => void;
}

export const createEditorCollaborationApi = (
  editor: Editor
): EditorCollaborationApi => ({
  setRasterCheckpoints(enabled, options) {
    editor.rasterCheckpoints.setEnabled(enabled, options);
  },

  get pointer() {
    return editor.pointerPoint;
  },

  setPointer(point) {
    setPointer(editor, point);
  },

  subscribePointer(listener) {
    return subscribePointer(editor, listener);
  },

  getCollaborators() {
    return getCollaborators(editor);
  },

  isCursorInViewport(cursor) {
    return isCursorInViewport(editor, cursor);
  },

  getCommentAnchorPoint(anchor) {
    return getAnchorPinPoint(editor, anchor);
  },

  getCommentAuthorName(comment) {
    return getCommentAuthorName(editor, comment);
  },

  isAgentAuthorId(authorId) {
    return isAgentAuthorId(authorId);
  },

  getCommentThreads(status) {
    const threads = getLiveCommentThreads(editor);
    return status
      ? threads.filter((thread) => getThreadStatus(thread) === status)
      : threads;
  },

  getThreadComments(threadId) {
    return getThreadComments(editor, threadId);
  },

  getCommentPins() {
    return getCommentPins(editor);
  },

  postComment(target, body, authorId) {
    const resolvedAuthorId = authorId ?? editor.commentAuthor.id;
    return "threadId" in target
      ? commentMutations.replyToThread(editor, target.threadId, {
          authorId: resolvedAuthorId,
          body,
        })
      : commentMutations.postThread(editor, target, {
          authorId: resolvedAuthorId,
          body,
        });
  },

  editComment(commentId, body) {
    commentMutations.editComment(editor, commentId, body);
  },

  deleteComment(commentId) {
    commentMutations.deleteComment(editor, commentId);
  },

  deleteThread(threadId) {
    commentMutations.deleteThread(editor, threadId);
  },

  resolveThread(threadId) {
    commentMutations.resolveThread(editor, threadId, editor.commentAuthor.id);
  },

  reopenThread(threadId) {
    commentMutations.reopenThread(editor, threadId);
  },

  setThreadWork(threadId, status, by) {
    commentMutations.setThreadWork(
      editor,
      threadId,
      status,
      by ?? editor.commentAuthor.id
    );
  },

  moveThread(threadId, anchor) {
    commentMutations.moveThread(editor, threadId, anchor);
  },

  openThread(threadId) {
    editor.getState().setCommentUi({ openThreadId: threadId, pending: null });
  },

  startComment(anchor) {
    editor.getState().setCommentUi({ openThreadId: null, pending: { anchor } });
  },

  closeComments() {
    editor.getState().setCommentUi({ openThreadId: null, pending: null });
  },

  setShowResolvedComments(showResolved) {
    editor.getState().setCommentUi({ showResolved });
  },
});
