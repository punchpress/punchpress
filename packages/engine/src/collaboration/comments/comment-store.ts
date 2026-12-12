import type {
  CommentRecord,
  CommentThreadRecord,
  PunchRecord,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

// tldraw `commenting/src/canvas/comment-store.ts`: typed reads over the
// store. Deleted records stay in the store as tombstones; "live" reads drop
// them.

export type CommentThreadStatus = "fixed" | "fixing" | "open" | "resolved";

export interface CommentAuthor {
  id: string;
  name: string;
}

const AGENT_PREFIX = "agent:";

export const getCommentThread = (
  editor: Editor,
  id: string
): CommentThreadRecord | undefined => {
  const record = editor.store.get(id);
  return record?.typeName === "comment-thread" ? record : undefined;
};

export const getComment = (
  editor: Editor,
  id: string
): CommentRecord | undefined => {
  const record = editor.store.get(id);
  return record?.typeName === "comment" ? record : undefined;
};

export const getCommentThreads = (editor: Editor): CommentThreadRecord[] => {
  return queryRecords<CommentThreadRecord>(editor, "comment-thread");
};

export const getLiveCommentThreads = (
  editor: Editor
): CommentThreadRecord[] => {
  const liveThreadIds = new Set(
    getLiveComments(editor).map((comment) => comment.threadId)
  );

  return getCommentThreads(editor)
    .filter((thread) => !thread.isDeleted && liveThreadIds.has(thread.id))
    .sort((a, b) => a.number - b.number);
};

// A deleted thread takes its comments with it.
export const getLiveComments = (editor: Editor): CommentRecord[] => {
  return queryRecords<CommentRecord>(editor, "comment").filter(
    (comment) =>
      !(
        comment.isDeleted ||
        getCommentThread(editor, comment.threadId)?.isDeleted
      )
  );
};

// Oldest first.
export const getThreadComments = (editor: Editor, threadId: string) => {
  return getLiveComments(editor)
    .filter((comment) => comment.threadId === threadId)
    .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
};

export const getThreadStatus = (
  thread: CommentThreadRecord
): CommentThreadStatus => {
  if (thread.resolved) {
    return "resolved";
  }

  return thread.work?.status ?? "open";
};

// Numbers never repeat: tombstoned threads still count.
export const getNextThreadNumber = (editor: Editor) => {
  return (
    getCommentThreads(editor).reduce(
      (max, thread) => Math.max(max, thread.number),
      0
    ) + 1
  );
};

export const isAgentAuthorId = (authorId: string) =>
  authorId.startsWith(AGENT_PREFIX);

export const toAgentAuthorId = (agentName: string) =>
  `${AGENT_PREFIX}${agentName}`;

export const getCommentAuthorName = (
  editor: Editor,
  comment: CommentRecord
) => {
  const agent = (comment.meta as { agent?: { name?: unknown } }).agent;

  if (typeof agent?.name === "string") {
    return agent.name;
  }

  if (isAgentAuthorId(comment.authorId)) {
    return comment.authorId.slice(AGENT_PREFIX.length);
  }

  const author: CommentAuthor = editor.commentAuthor;
  return comment.authorId === author.id ? author.name : comment.authorId;
};

const queryRecords = <T extends PunchRecord>(
  editor: Editor,
  typeName: T["typeName"]
): T[] => {
  return Object.values(editor.store.getRecords()).filter(
    (record): record is T => record.typeName === typeName
  );
};
