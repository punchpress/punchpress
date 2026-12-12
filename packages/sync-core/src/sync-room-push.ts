import {
  areRecordsEqual as isEqual,
  type RecordType,
  type StoreSchema,
  type UnknownRecord,
} from "@punchpress/store";
import type { NetworkDiff } from "./diff";
import type { PushRequest } from "./protocol";
import type { RoomSession } from "./room-session";
import type { SyncLog } from "./socket-room-types";
import {
  applyStagedChange,
  checkStagedInvariants,
  stageDocumentDiff,
  stagePresenceChange,
} from "./sync-room-staging";
import type {
  ActualChanges,
  PresenceStore,
  ValidateChanges,
} from "./sync-room-types";
import {
  type SyncForwardDiff,
  type SyncStorage,
  type SyncStorageTransaction,
  toNetworkDiff,
} from "./sync-storage";

export interface PushExecutionResult<R extends UnknownRecord> {
  broadcast: {
    diff: SyncForwardDiff<R>;
    networkDiff: NetworkDiff<R>;
  } | null;
  documentClock: number;
  pushAction: "commit" | "discard" | { rebaseWithDiff: NetworkDiff<R> };
}

export const executeRoomPush = <R extends UnknownRecord>({
  broadcastChanges,
  documentTypes,
  internalTxnId,
  log,
  message,
  presenceStore,
  presenceType,
  schema,
  session,
  storage,
  validateChanges,
}: {
  broadcastChanges: (txn: SyncStorageTransaction<R>) => void;
  documentTypes: Set<string>;
  internalTxnId: string;
  log?: SyncLog;
  message: PushRequest<R>;
  presenceStore: PresenceStore<R>;
  presenceType: RecordType<R> | null;
  schema: StoreSchema<R>;
  session: RoomSession<R> | null;
  storage: SyncStorage<R>;
  validateChanges?: ValidateChanges<R>;
}): PushExecutionResult<R> => {
  const { result, documentClock, changes } = storage.transaction(
    (txn) => {
      broadcastChanges(txn);
      const docChanges: ActualChanges<R> = { diffs: null };
      const presenceChanges: ActualChanges<R> = { diffs: null };

      if (presenceType && session?.presenceId && message.presence) {
        const change = stagePresenceChange(
          presenceStore,
          presenceType,
          session.presenceId,
          message.presence,
          schema
        );

        if (change) {
          applyStagedChange(presenceStore, presenceChanges, change);
        }
      }

      if (message.diff) {
        const staged = stageDocumentDiff(
          txn,
          session,
          message.diff,
          schema,
          documentTypes,
          log
        );

        for (const change of checkStagedInvariants(
          txn,
          staged,
          validateChanges,
          log
        )) {
          applyStagedChange(txn, docChanges, change);
        }
      }

      return { docChanges, presenceChanges };
    },
    { emitChanges: "when-different", id: internalTxnId }
  );

  if (changes && session) {
    result.docChanges.diffs = {
      diff: changes,
      networkDiff: toNetworkDiff(changes),
    };
  }

  const networkDiff = result.docChanges.diffs?.networkDiff;
  const pushAction = isEqual(networkDiff, message.diff)
    ? "commit"
    : networkDiff
      ? { rebaseWithDiff: networkDiff }
      : "discard";

  const { docChanges, presenceChanges } = result;
  const broadcast =
    docChanges.diffs || presenceChanges.diffs
      ? {
          diff: {
            deletes: [
              ...(docChanges.diffs?.diff.deletes ?? []),
              ...(presenceChanges.diffs?.diff.deletes ?? []),
            ],
            puts: {
              ...docChanges.diffs?.diff.puts,
              ...presenceChanges.diffs?.diff.puts,
            },
          },
          networkDiff: {
            ...docChanges.diffs?.networkDiff,
            ...presenceChanges.diffs?.networkDiff,
          },
        }
      : null;

  return { broadcast, documentClock, pushAction };
};
