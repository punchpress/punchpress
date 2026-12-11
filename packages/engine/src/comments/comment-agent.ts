import type {
  CommentAnchor,
  CommentThreadRecord,
} from "@punchpress/punch-schema";
import { getAnchorWorldPoint } from "./anchor-geometry";
import {
  postThread,
  replyToThread,
  setThreadWork,
} from "./comment-mutations";
import {
  type CommentThreadStatus,
  getCommentAuthorName,
  getCommentThread,
  getLiveCommentThreads,
  getThreadComments,
  getThreadStatus,
  isAgentAuthorId,
  toAgentAuthorId,
} from "./comment-store";
import {
  findFrameAt,
  fromFrameLocal,
  type Rect,
  toAgentAnchor,
  toFrameSummary,
} from "./comment-frames";

// The agent surface (Cape's `read_comments` / `answer_comment`, tldraw's
// `write_comment`). Agents speak frame-local coordinates and bare ids; the
// store keeps world anchors and prefixed ids. Agents never resolve: that is
// the person's acceptance. Writes merge as `remote` changes, as a host
// pushing an agent's reply would.

export type CommentRefusal =
  | "frame_not_found"
  | "invalid_body"
  | "invalid_point"
  | "invalid_region"
  | "invalid_status"
  | "node_not_found"
  | "thread_deleted"
  | "thread_not_found"
  | "thread_resolved";

export type CommentAgentResult<T> =
  | ({ ok: true } & T)
  | { ok: false; refusal: CommentRefusal };

export type ReadCommentsStatus = CommentThreadStatus | "all";

export type CommentTarget =
  | { nodeId: string }
  | { frameId?: string; x: number; y: number }
  | { frameId?: string; h: number; w: number; x: number; y: number };

type ThreadRef = { number: number } | { threadId: string };

// How an agent's comment write lands: the agent session's `commit`, so a
// room peer pushes it. Default: a remote write on this editor, off undo.
type CommentCommit = (write: () => void) => void;

const commitAsRemote = (editor) => (write: () => void) =>
  editor.store.mergeRemoteChanges(write);

const MAX_BODY_LENGTH = 4000;
const THREAD_PREFIX = "comment-thread:";
const AGENT_STATUSES = new Set(["fixed", "fixing", "open"]);

export const readComments = (
  editor,
  { status }: { status?: ReadCommentsStatus } = {}
) => {
  return getLiveCommentThreads(editor)
    .filter((thread) => matchesStatus(getThreadStatus(thread), status))
    .map((thread) => describeThread(editor, thread));
};

export const answerComment = (
  editor,
  input: ThreadRef & {
    agentName: string;
    reply?: string;
    status?: "fixed" | "fixing" | "open";
  },
  commit: CommentCommit = commitAsRemote(editor)
): CommentAgentResult<{ thread: ReturnType<typeof describeThread> }> => {
  const thread = findThread(editor, input);

  if (!thread) {
    return refuse("thread_not_found");
  }

  if (thread.isDeleted) {
    return refuse("thread_deleted");
  }

  if (thread.resolved) {
    return refuse("thread_resolved");
  }

  if (input.status !== undefined && !AGENT_STATUSES.has(input.status)) {
    return refuse("invalid_status");
  }

  const body = input.reply === undefined ? null : parseBody(input.reply);

  if (body === false) {
    return refuse("invalid_body");
  }

  const authorId = toAgentAuthorId(input.agentName);

  commit(() => {
    if (input.status) {
      setThreadWork(
        editor,
        thread.id,
        input.status === "open" ? null : input.status,
        authorId
      );
    }

    if (body) {
      replyToThread(editor, thread.id, {
        authorId,
        body,
        meta: { agent: { name: input.agentName } },
      });
    }
  });

  return {
    ok: true,
    thread: describeThread(editor, getCommentThread(editor, thread.id)),
  };
};

export const writeComment = (
  editor,
  input: { agentName: string; target: CommentTarget; text: string },
  commit: CommentCommit = commitAsRemote(editor)
): CommentAgentResult<{ number: number; threadId: string }> => {
  const body = parseBody(input.text);

  if (body === false) {
    return refuse("invalid_body");
  }

  const anchor = toStoredAnchor(editor, input.target);

  if (typeof anchor === "string") {
    return refuse(anchor);
  }

  let threadId = "";
  commit(() => {
    threadId = postThread(editor, anchor, {
      authorId: toAgentAuthorId(input.agentName),
      body,
      meta: { agent: { name: input.agentName } },
    });
  });
  const thread = getCommentThread(editor, threadId);

  return {
    number: thread.number,
    ok: true,
    threadId: stripThreadPrefix(threadId),
  };
};

const describeThread = (editor, thread: CommentThreadRecord) => {
  const anchor = thread.anchor;
  const node =
    anchor.type === "shape" ? editor.getNode(anchor.shapeId) : null;
  const frame = getThreadFrame(editor, anchor);

  return {
    anchor: toAgentAnchor(editor, anchor, frame),
    comments: getThreadComments(editor, thread.id).map((comment) => ({
      authorId: comment.authorId,
      authorName: getCommentAuthorName(editor, comment),
      body: comment.body,
      commentId: comment.id.slice("comment:".length),
      createdAt: comment.createdAt,
      isAgent: isAgentAuthorId(comment.authorId),
    })),
    frame: frame ? toFrameSummary(editor, frame) : null,
    node: node
      ? {
          id: node.id,
          name: editor.getLayerRow(node.id)?.label ?? node.id,
          type: node.type,
        }
      : null,
    number: thread.number,
    status: getThreadStatus(thread),
    threadId: stripThreadPrefix(thread.id),
  };
};

const toStoredAnchor = (
  editor,
  target: CommentTarget
): CommentAnchor | CommentRefusal => {
  if ("nodeId" in target) {
    return editor.getNode(target.nodeId)
      ? {
          isPrecise: false,
          shapeId: target.nodeId,
          type: "shape",
          x: 0.5,
          y: 0.5,
        }
      : "node_not_found";
  }

  const isRegion = "w" in target;
  const values = isRegion
    ? [target.x, target.y, target.w, target.h]
    : [target.x, target.y];

  if (!values.every(Number.isFinite)) {
    return isRegion ? "invalid_region" : "invalid_point";
  }

  if (isRegion && !(target.w > 0 && target.h > 0)) {
    return "invalid_region";
  }

  const origin = fromFrameLocal(editor, target.frameId);

  if (!origin) {
    return "frame_not_found";
  }

  const x = origin.x + target.x;
  const y = origin.y + target.y;

  return isRegion
    ? { h: target.h, type: "region", w: target.w, x, y }
    : { type: "point", x, y };
};

const getThreadFrame = (editor, anchor: CommentAnchor) => {
  if (anchor.type === "shape") {
    let node = editor.getNode(anchor.shapeId);

    while (node && node.type !== "artboard") {
      node = editor.getNode(node.parentId);
    }

    return node ?? null;
  }

  const point = getAnchorWorldPoint(editor, anchor);
  const region: Rect | null =
    anchor.type === "region"
      ? { h: anchor.h, w: anchor.w, x: anchor.x, y: anchor.y }
      : null;

  return point ? findFrameAt(editor, region ?? { ...point, h: 0, w: 0 }) : null;
};

const findThread = (editor, ref: ThreadRef) => {
  if ("threadId" in ref) {
    const id = ref.threadId.startsWith(THREAD_PREFIX)
      ? ref.threadId
      : `${THREAD_PREFIX}${ref.threadId}`;
    return getCommentThread(editor, id);
  }

  return Object.values(editor.store.getRecords()).find(
    (record: any) =>
      record.typeName === "comment-thread" && record.number === ref.number
  ) as CommentThreadRecord | undefined;
};

// Trimmed, non-empty, at most 4000 characters; `false` when invalid.
const parseBody = (value: unknown) => {
  if (typeof value !== "string") {
    return false;
  }

  const body = value.trim();
  return body.length > 0 && body.length <= MAX_BODY_LENGTH ? body : false;
};

const matchesStatus = (
  status: CommentThreadStatus,
  filter: ReadCommentsStatus | undefined
) => {
  if (filter === "all") {
    return true;
  }

  return filter ? status === filter : status === "open" || status === "fixing";
};

const stripThreadPrefix = (id: string) => id.slice(THREAD_PREFIX.length);

const refuse = (refusal: CommentRefusal) => ({ ok: false as const, refusal });
