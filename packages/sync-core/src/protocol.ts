// Mirrors tldraw `sync-core/src/lib/protocol.ts`.
import type { SerializedSchema, UnknownRecord } from "@punchpress/store";
import type { NetworkDiff, ObjectDiff, RecordOpType } from "./diff";

// Punch Press's own protocol line; tldraw's legacy-version shims are dropped.
export const SYNC_PROTOCOL_VERSION = 1;

export type ServerSentEvent<R extends UnknownRecord> =
  | {
      connectRequestId: string;
      diff: NetworkDiff<R>;
      hydrationType: "wipe_all" | "wipe_presence";
      protocolVersion: number;
      schema: SerializedSchema;
      serverClock: number;
      type: "connect";
    }
  | { type: "pong" }
  | { data: ServerSentDataEvent<R>[]; type: "data" }
  | { data: unknown; type: "custom" }
  | ServerSentDataEvent<R>;

export type ServerSentDataEvent<R extends UnknownRecord> =
  | {
      diff: NetworkDiff<R>;
      serverClock: number;
      type: "patch";
    }
  | {
      action: "discard" | "commit" | { rebaseWithDiff: NetworkDiff<R> };
      clientClock: number;
      serverClock: number;
      type: "push_result";
    };

export interface PushRequest<R extends UnknownRecord> {
  clientClock: number;
  diff?: NetworkDiff<R>;
  presence?:
    | [typeof RecordOpType.Patch, ObjectDiff]
    | [typeof RecordOpType.Put, R];
  type: "push";
}

export interface ConnectRequest {
  connectRequestId: string;
  lastServerClock: number;
  protocolVersion: number;
  schema: SerializedSchema;
  type: "connect";
}

export interface PingRequest {
  type: "ping";
}

export type ClientSentEvent<R extends UnknownRecord> =
  | PushRequest<R>
  | ConnectRequest
  | PingRequest;
