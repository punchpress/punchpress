import type {
  CommentAnchor,
  CommentRecord,
  CommentThreadRecord,
  CommentWork,
  InstancePresenceRecord,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getCollaborators } from "./collaborators";
import * as commentMutations from "./comments/comment-mutations";
import { type CommentPin, getCommentPins } from "./comments/comment-pins";
import {
  type CommentThreadStatus,
  getLiveCommentThreads,
  getThreadComments,
  getThreadStatus,
} from "./comments/comment-store";
import {
  type PointerPoint,
  setPointer as setEditorPointer,
  subscribePointer as subscribeEditorPointer,
} from "./pointer";

export interface EditorCollaborationSlice {
  closeComments(): void;
  deleteComment(commentId: string): void;
  deleteThread(threadId: string): void;
  editComment(commentId: string, body: string): void;
  getCollaborators(): InstancePresenceRecord[];
  getCommentPins(): CommentPin[];
  getCommentThreads(status?: CommentThreadStatus): CommentThreadRecord[];
  getThreadComments(threadId: string): CommentRecord[];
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

export const editorCollaborationSlice: EditorCollaborationSlice &
  ThisType<Editor> = {
  setRasterCheckpoints(enabled, options) {
    this.rasterCheckpoints.setEnabled(enabled, options);
  },

  get pointer() {
    return this.pointerPoint;
  },

  setPointer(point) {
    setEditorPointer(this, point);
  },

  subscribePointer(listener) {
    return subscribeEditorPointer(this, listener);
  },

  getCollaborators() {
    return getCollaborators(this);
  },

  getCommentThreads(status) {
    const threads = getLiveCommentThreads(this);
    return status
      ? threads.filter((thread) => getThreadStatus(thread) === status)
      : threads;
  },

  getThreadComments(threadId) {
    return getThreadComments(this, threadId);
  },

  getCommentPins() {
    return getCommentPins(this);
  },

  postComment(target, body, authorId) {
    const resolvedAuthorId = authorId ?? this.commentAuthor.id;
    return "threadId" in target
      ? commentMutations.replyToThread(this, target.threadId, {
          authorId: resolvedAuthorId,
          body,
        })
      : commentMutations.postThread(this, target, {
          authorId: resolvedAuthorId,
          body,
        });
  },

  editComment(commentId, body) {
    commentMutations.editComment(this, commentId, body);
  },

  deleteComment(commentId) {
    commentMutations.deleteComment(this, commentId);
  },

  deleteThread(threadId) {
    commentMutations.deleteThread(this, threadId);
  },

  resolveThread(threadId) {
    commentMutations.resolveThread(this, threadId, this.commentAuthor.id);
  },

  reopenThread(threadId) {
    commentMutations.reopenThread(this, threadId);
  },

  setThreadWork(threadId, status, by) {
    commentMutations.setThreadWork(
      this,
      threadId,
      status,
      by ?? this.commentAuthor.id
    );
  },

  moveThread(threadId, anchor) {
    commentMutations.moveThread(this, threadId, anchor);
  },

  openThread(threadId) {
    this.getState().setCommentUi({ openThreadId: threadId, pending: null });
  },

  startComment(anchor) {
    this.getState().setCommentUi({ openThreadId: null, pending: { anchor } });
  },

  closeComments() {
    this.getState().setCommentUi({ openThreadId: null, pending: null });
  },

  setShowResolvedComments(showResolved) {
    this.getState().setCommentUi({ showResolved });
  },
};
