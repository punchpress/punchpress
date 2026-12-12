import {
  createEmptyRecordsDiff,
  type RecordsDiff,
  squashRecordDiffsMutable,
  type UnknownRecord,
} from "@punchpress/store";
import { getNetworkDiff } from "./diff";
import type { PushRequest } from "./protocol";
import { getPresenceOp } from "./sync-client-diff";

export class SyncPushQueue<R extends UnknownRecord> {
  pendingPushRequests: PushRequest<R>[] = [];
  speculativeChanges: RecordsDiff<R> = createEmptyRecordsDiff();
  private clientClock = 0;
  private lastPushedPresenceState: R | null = null;
  private unsentChanges: {
    nextDiff?: RecordsDiff<R>;
    nextPresence?: R | null;
  } = {};
  private waiters: {
    clientClock: number;
    reject: (error: Error) => void;
    resolve: () => void;
  }[] = [];

  get unsentDiff(): RecordsDiff<R> | undefined {
    return this.unsentChanges.nextDiff;
  }

  recordLocalChange(change: RecordsDiff<R>, isConnected: boolean): boolean {
    squashRecordDiffsMutable(this.speculativeChanges, [change]);

    if (!isConnected) {
      return false;
    }

    this.unsentChanges.nextDiff ??= createEmptyRecordsDiff();
    squashRecordDiffsMutable(this.unsentChanges.nextDiff, [change]);
    return true;
  }

  recordPresence(nextPresence: R | null, isConnected: boolean): boolean {
    if (!isConnected) {
      return false;
    }

    this.unsentChanges.nextPresence = nextPresence;
    return true;
  }

  sendNow(
    isConnected: boolean,
    sendMessage: (request: PushRequest<R>) => void
  ) {
    if (!isConnected) {
      return;
    }

    const { nextDiff, nextPresence } = this.unsentChanges;
    const diff = nextDiff ? (getNetworkDiff(nextDiff) ?? undefined) : undefined;
    const presence = nextPresence
      ? getPresenceOp(this.lastPushedPresenceState, nextPresence)
      : undefined;

    if (!(diff || presence)) {
      return;
    }

    const pushRequest: PushRequest<R> = {
      clientClock: this.clientClock,
      diff,
      presence,
      type: "push",
    };
    sendMessage(pushRequest);

    if (nextPresence) {
      this.lastPushedPresenceState = nextPresence;
    }

    this.clientClock++;
    this.pendingPushRequests.push(pushRequest);
    this.unsentChanges = {};
  }

  waitForPendingFlush(): Promise<void> {
    const last = this.pendingPushRequests.at(-1);

    if (!last) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      this.waiters.push({ clientClock: last.clientClock, reject, resolve });
    });
  }

  resolveFlushed() {
    const oldestPending =
      this.pendingPushRequests[0]?.clientClock ?? Number.POSITIVE_INFINITY;
    const waiters = this.waiters;
    this.waiters = [];

    for (const waiter of waiters) {
      if (waiter.clientClock < oldestPending) {
        waiter.resolve();
      } else {
        this.waiters.push(waiter);
      }
    }
  }

  rejectFlushed(message: string) {
    const waiters = this.waiters;
    this.waiters = [];

    for (const waiter of waiters) {
      waiter.reject(new Error(message));
    }
  }

  takeSpeculativeChanges(): RecordsDiff<R> {
    const stashed = this.speculativeChanges;
    this.speculativeChanges = createEmptyRecordsDiff();
    return stashed;
  }

  clearSpeculativeChanges() {
    this.speculativeChanges = createEmptyRecordsDiff();
  }

  resetForDisconnect() {
    this.lastPushedPresenceState = null;
    this.pendingPushRequests = [];
    this.unsentChanges = {};
    this.rejectFlushed("Sync connection reset");
  }
}
