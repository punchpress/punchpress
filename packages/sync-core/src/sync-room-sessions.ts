import type { RecordType, UnknownRecord } from "@punchpress/store";
import type { NetworkDiff } from "./diff";
import type { ServerSentDataEvent, ServerSentEvent } from "./protocol";
import {
  type RoomSession,
  RoomSessionState,
  SESSION_REMOVAL_WAIT_TIME,
  SESSION_START_WAIT_TIME,
} from "./room-session";
import type { SyncLog } from "./socket-room-types";
import {
  clearSessionDebounceTimer,
  safeCloseRoomSocket,
  timeSince,
} from "./sync-room-connect";
import {
  DATA_MESSAGE_DEBOUNCE_INTERVAL,
  type PresenceStore,
  type RoomSocket,
} from "./sync-room-types";
import { type SyncForwardDiff, toNetworkDiff } from "./sync-storage";
import { throttle } from "./throttle";

export class RoomSessionManager<R extends UnknownRecord> {
  readonly sessions = new Map<string, RoomSession<R>>();
  private isClosed = false;
  private readonly getDocumentClock: () => number;
  private readonly log?: SyncLog;
  private readonly onSessionRemoved?: (sessionId: string) => void;
  private readonly presenceStore: PresenceStore<R>;
  private readonly presenceType: RecordType<R> | null;
  private pruneTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly sessionIdleTimeout: number;

  readonly pruneSessions = throttle(() => {
    if (this.pruneTimer) {
      clearTimeout(this.pruneTimer);
      this.pruneTimer = null;
    }

    for (const client of this.sessions.values()) {
      switch (client.state) {
        case RoomSessionState.Connected:
          if (
            timeSince(client.lastInteractionTime) > this.sessionIdleTimeout ||
            !client.socket.isOpen
          ) {
            this.cancelSession(client.sessionId);
          }
          break;
        case RoomSessionState.AwaitingConnectMessage:
          if (
            timeSince(client.sessionStartTime) > SESSION_START_WAIT_TIME ||
            !client.socket.isOpen
          ) {
            this.removeSession(client.sessionId);
          } else {
            this.scheduleFollowUpPrune();
          }
          break;
        case RoomSessionState.AwaitingRemoval:
          if (timeSince(client.cancellationTime) > SESSION_REMOVAL_WAIT_TIME) {
            this.removeSession(client.sessionId);
          } else {
            this.scheduleFollowUpPrune();
          }
          break;
        default:
          break;
      }
    }
  }, 1000);

  constructor(opts: {
    getDocumentClock: () => number;
    log?: SyncLog;
    onSessionRemoved?: (sessionId: string) => void;
    presenceStore: PresenceStore<R>;
    presenceType: RecordType<R> | null;
    sessionIdleTimeout: number;
  }) {
    this.getDocumentClock = opts.getDocumentClock;
    this.log = opts.log;
    this.onSessionRemoved = opts.onSessionRemoved;
    this.presenceStore = opts.presenceStore;
    this.presenceType = opts.presenceType;
    this.sessionIdleTimeout = opts.sessionIdleTimeout;
  }

  disposeTimers() {
    this.pruneSessions.cancel();

    if (this.pruneTimer) {
      clearTimeout(this.pruneTimer);
      this.pruneTimer = null;
    }
  }

  closeAll() {
    this.isClosed = true;
    this.disposeTimers();

    for (const session of this.sessions.values()) {
      clearSessionDebounceTimer(session);
      safeCloseRoomSocket(session.socket);
    }

    this.sessions.clear();
  }

  handleNewSession(sessionId: string, socket: RoomSocket<R>) {
    if (this.isClosed) {
      socket.close();
      return;
    }

    const existing = this.sessions.get(sessionId);

    if (existing) {
      clearSessionDebounceTimer(existing);
    }

    this.sessions.set(sessionId, {
      presenceId: existing?.presenceId ?? this.presenceType?.createId() ?? null,
      sessionId,
      sessionStartTime: Date.now(),
      socket,
      state: RoomSessionState.AwaitingConnectMessage,
    });
  }

  markConnected(session: RoomSession<R>) {
    this.sessions.set(session.sessionId, {
      debounceTimer: null,
      lastInteractionTime: Date.now(),
      outstandingDataMessages: [],
      presenceId: session.presenceId,
      sessionId: session.sessionId,
      socket: session.socket,
      state: RoomSessionState.Connected,
    });
  }

  forceAllReconnect() {
    for (const session of this.sessions.values()) {
      if (session.state === RoomSessionState.Connected) {
        this.removeSession(session.sessionId);
      }
    }
  }

  broadcastPatch(
    diff: SyncForwardDiff<R>,
    networkDiff?: NetworkDiff<R>,
    sourceSessionId?: string
  ) {
    const patch = networkDiff ?? toNetworkDiff(diff);

    for (const session of this.sessions.values()) {
      if (
        session.state !== RoomSessionState.Connected ||
        session.sessionId === sourceSessionId
      ) {
        continue;
      }

      if (!session.socket.isOpen) {
        this.cancelSession(session.sessionId);
        continue;
      }

      this.sendMessage(session.sessionId, {
        diff: patch,
        serverClock: this.getDocumentClock(),
        type: "patch",
      });
    }
  }

  sendMessage(
    sessionId: string,
    message: ServerSentEvent<R> | ServerSentDataEvent<R>
  ) {
    const session = this.sessions.get(sessionId);

    if (!session || session.state !== RoomSessionState.Connected) {
      this.log?.warn?.(
        "Tried to send message to a missing or disconnected session",
        message.type
      );
      return;
    }

    if (!session.socket.isOpen) {
      this.cancelSession(sessionId);
      return;
    }

    if (message.type !== "patch" && message.type !== "push_result") {
      if (message.type !== "pong") {
        this.flushDataMessages(sessionId);
      }

      session.socket.sendMessage(message);
      return;
    }

    if (session.debounceTimer === null) {
      session.socket.sendMessage({ data: [message], type: "data" });
      session.debounceTimer = setTimeout(
        () => this.flushDataMessages(sessionId),
        DATA_MESSAGE_DEBOUNCE_INTERVAL
      );
    } else {
      session.outstandingDataMessages.push(message);
    }
  }

  flushDataMessages(sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session || session.state !== RoomSessionState.Connected) {
      return;
    }

    session.debounceTimer = null;

    if (session.outstandingDataMessages.length === 0) {
      return;
    }

    const data = session.outstandingDataMessages;
    session.outstandingDataMessages = [];

    if (session.socket.isOpen) {
      session.socket.sendMessage({ data, type: "data" });
    } else {
      this.cancelSession(sessionId);
    }
  }

  removeSession(sessionId: string, fatalReason?: string) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      this.log?.warn?.("Tried to remove unknown session");
      return;
    }

    this.sessions.delete(sessionId);
    clearSessionDebounceTimer(session);
    safeCloseRoomSocket(session.socket, fatalReason);

    if (session.presenceId && this.presenceStore.get(session.presenceId)) {
      this.presenceStore.delete(session.presenceId);
      this.broadcastPatch({ deletes: [session.presenceId], puts: {} });
    }

    this.onSessionRemoved?.(sessionId);
  }

  cancelSession(sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session || session.state === RoomSessionState.AwaitingRemoval) {
      return;
    }

    clearSessionDebounceTimer(session);
    this.sessions.set(sessionId, {
      cancellationTime: Date.now(),
      presenceId: session.presenceId,
      sessionId,
      socket: session.socket,
      state: RoomSessionState.AwaitingRemoval,
    });
    safeCloseRoomSocket(session.socket);
    this.scheduleFollowUpPrune();
  }

  private scheduleFollowUpPrune() {
    if (this.isClosed || this.pruneTimer) {
      return;
    }

    this.pruneTimer = setTimeout(
      this.pruneSessions,
      SESSION_REMOVAL_WAIT_TIME + 100
    );
  }
}
