// biome-ignore lint/performance/noBarrelFile: package root public API

export { ClientWebSocketAdapter } from "./client-websocket-adapter";
export type {
  AppendOp,
  DeleteOp,
  NetworkDiff,
  ObjectDiff,
  PatchOp,
  PutOp,
  RecordOp,
  ValueOp,
} from "./diff";
export {
  applyObjectDiff,
  diffRecord,
  getNetworkDiff,
  RecordOpType,
  ValueOpType,
} from "./diff";
export { InMemorySocketPair } from "./in-memory-socket-pair";
export { InMemorySyncStorage } from "./in-memory-sync-storage";
export type {
  ClientSentEvent,
  ConnectRequest,
  PingRequest,
  PushRequest,
  ServerSentDataEvent,
  ServerSentEvent,
} from "./protocol";
export { SYNC_PROTOCOL_VERSION } from "./protocol";
export type {
  RoomStoreMethods,
  SocketRoomOptions,
  SyncLog,
  WebSocketMinimal,
} from "./socket-room";
export { SocketRoom } from "./socket-room";
export type {
  Observable,
  PersistentClientSocket,
  PersistentClientSocketStatus,
  PresenceMode,
  SocketStatusChangeEvent,
  SocketStatusListener,
  SyncClientConfig,
} from "./sync-client";
export {
  SyncClient,
  SyncError,
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client";
export type { RoomSnapshot, RoomSocket, ValidateChanges } from "./sync-room";
export { SyncRoom } from "./sync-room";
export type {
  SyncForwardDiff,
  SyncStorage,
  SyncStorageChange,
  SyncStorageTransaction,
} from "./sync-storage";
export { loadSnapshotIntoStorage } from "./sync-storage";
