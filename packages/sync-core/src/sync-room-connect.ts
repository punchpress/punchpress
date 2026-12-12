import {
  areRecordsEqual as isEqual,
  type RecordType,
  type SerializedSchema,
  type StoreSchema,
  type UnknownRecord,
} from "@punchpress/store";
import { type NetworkDiff, RecordOpType } from "./diff";
import {
  type ConnectRequest,
  type ServerSentEvent,
  SYNC_PROTOCOL_VERSION,
} from "./protocol";
import { type RoomSession, RoomSessionState } from "./room-session";
import {
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client-types";
import type { PresenceStore, RoomSocket } from "./sync-room-types";
import { type SyncStorageTransaction, toNetworkDiff } from "./sync-storage";

const MAX_CLOSE_REASON_BYTES = 123;

export const resolveRoomSchemaTypes = <R extends UnknownRecord>(
  schema: StoreSchema<R>
): { documentTypes: Set<string>; presenceType: RecordType<R> | null } => {
  const types = Object.values(schema.types);
  const documentTypes = new Set(
    types.filter((t) => t.scope === "document").map((t) => t.typeName)
  );
  const presenceTypes = types.filter((t) => t.scope === "presence");

  if (presenceTypes.length > 1) {
    throw new Error(
      `SyncRoom: exactly zero or one presence type is expected, but found ${presenceTypes.length}`
    );
  }

  return { documentTypes, presenceType: presenceTypes[0] ?? null };
};

export const getConnectRejectionReason = <R extends UnknownRecord>(
  message: ConnectRequest,
  serializedSchema: SerializedSchema,
  schema: StoreSchema<R>
): SyncErrorCloseEventReason | null => {
  if (message.protocolVersion !== SYNC_PROTOCOL_VERSION) {
    return (message.protocolVersion ?? 0) < SYNC_PROTOCOL_VERSION
      ? SyncErrorCloseEventReason.CLIENT_TOO_OLD
      : SyncErrorCloseEventReason.SERVER_TOO_OLD;
  }

  if (!isEqual(message.schema, serializedSchema)) {
    return getSchemaVersionMismatchReason(
      message.schema,
      serializedSchema,
      schema
    );
  }

  return null;
};

export const getSchemaVersionMismatchReason = <R extends UnknownRecord>(
  theirSchema: SerializedSchema,
  serializedSchema: SerializedSchema,
  schema: StoreSchema<R>
) => {
  if (
    theirSchema?.schemaVersion !== serializedSchema.schemaVersion ||
    typeof theirSchema.sequences !== "object" ||
    theirSchema.sequences === null
  ) {
    return (theirSchema?.schemaVersion ?? 0) > serializedSchema.schemaVersion
      ? SyncErrorCloseEventReason.SERVER_TOO_OLD
      : SyncErrorCloseEventReason.CLIENT_TOO_OLD;
  }

  return schema.getMigrationsSince(theirSchema).ok
    ? SyncErrorCloseEventReason.CLIENT_TOO_OLD
    : SyncErrorCloseEventReason.SERVER_TOO_OLD;
};

export const buildConnectResponse = <R extends UnknownRecord>(
  txn: SyncStorageTransaction<R>,
  session: RoomSession<R>,
  message: ConnectRequest,
  presenceStore: PresenceStore<R>,
  schema: StoreSchema<R>
): Extract<ServerSentEvent<R>, { type: "connect" }> => {
  const docChanges = txn.getChangesSince(message.lastServerClock);
  const presenceDiff: NetworkDiff<R> = {};

  for (const presence of presenceStore.values()) {
    if (presence.id !== session.presenceId) {
      presenceDiff[presence.id] = [RecordOpType.Put, presence];
    }
  }

  return {
    connectRequestId: message.connectRequestId,
    diff: {
      ...presenceDiff,
      ...(docChanges ? toNetworkDiff(docChanges.diff) : {}),
    },
    hydrationType: docChanges?.wipeAll ? "wipe_all" : "wipe_presence",
    protocolVersion: SYNC_PROTOCOL_VERSION,
    schema: schema.serialize(),
    serverClock: txn.getClock(),
    type: "connect",
  };
};

export const truncateCloseReason = (reason: string) => {
  const encoder = new TextEncoder();
  const totalBytes = encoder.encode(reason).length;

  if (totalBytes <= MAX_CLOSE_REASON_BYTES) {
    return reason;
  }

  const suffix = (dropped: number) => `... (+${dropped} bytes)`;
  const budget = MAX_CLOSE_REASON_BYTES - suffix(totalBytes).length;
  let out = "";
  let outBytes = 0;

  for (const char of reason) {
    const charBytes = encoder.encode(char).length;

    if (outBytes + charBytes > budget) {
      break;
    }

    out += char;
    outBytes += charBytes;
  }

  return out + suffix(totalBytes - outBytes);
};

export const safeCloseRoomSocket = <R extends UnknownRecord>(
  socket: RoomSocket<R>,
  fatalReason?: string
) => {
  try {
    if (fatalReason) {
      socket.close(SyncErrorCloseEventCode, truncateCloseReason(fatalReason));
    } else {
      socket.close();
    }
  } catch {
    return;
  }
};

export const clearSessionDebounceTimer = <R extends UnknownRecord>(
  session: RoomSession<R>
) => {
  if (
    session.state === RoomSessionState.Connected &&
    session.debounceTimer !== null
  ) {
    clearTimeout(session.debounceTimer);
    session.debounceTimer = null;
    session.outstandingDataMessages = [];
  }
};

export const timeSince = (time: number) => Date.now() - time;
