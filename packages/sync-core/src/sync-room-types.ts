import type { SerializedSchema, UnknownRecord } from "@punchpress/store";
import type { NetworkDiff, ObjectDiff } from "./diff";
import type { ServerSentEvent } from "./protocol";
import type { SyncForwardDiff } from "./sync-storage";

export interface RoomSocket<R extends UnknownRecord> {
  close(code?: number, reason?: string): void;
  readonly isOpen: boolean;
  sendMessage(msg: ServerSentEvent<R>): void;
}

export interface RoomSnapshot {
  clock?: number;
  documentClock?: number;
  documents: Array<{ lastChangedClock: number; state: UnknownRecord }>;
  schema?: SerializedSchema;
  tombstoneHistoryStartsAtClock?: number;
  tombstones?: Record<string, number>;
}

export type ValidateChanges<R extends UnknownRecord> = (
  get: (id: string) => R | undefined,
  changedIds: string[],
  values: () => Iterable<R>
) => void;

export const DATA_MESSAGE_DEBOUNCE_INTERVAL = 1000 / 60;

export type StagedChange<R extends UnknownRecord> =
  | { id: string; next: R; prev: null; type: "create" }
  | { diff: ObjectDiff; id: string; next: R; prev: R; type: "update" }
  | { id: string; next: null; prev: R; type: "delete" };

export interface ActualChanges<R extends UnknownRecord> {
  diffs: { diff: SyncForwardDiff<R>; networkDiff: NetworkDiff<R> } | null;
}

export interface MinimalDocStore<R extends UnknownRecord> {
  delete(id: string): void;
  get(id: string): R | undefined;
  set(id: string, record: R): void;
}

export class PresenceStore<
  R extends UnknownRecord,
> implements MinimalDocStore<R> {
  private readonly presences = new Map<string, R>();

  get(id: string) {
    return this.presences.get(id);
  }

  set(id: string, state: R) {
    this.presences.set(id, state);
  }

  delete(id: string) {
    this.presences.delete(id);
  }

  values() {
    return this.presences.values();
  }
}
