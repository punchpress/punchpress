import type { CommentThreadStatus } from "./comment-store";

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
