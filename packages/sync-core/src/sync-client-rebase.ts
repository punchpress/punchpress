import {
  type RecordsDiff,
  reverseRecordsDiff,
  type Store,
  type UnknownRecord,
} from "@punchpress/store";
import { getNetworkDiff, type NetworkDiff, RecordOpType } from "./diff";
import type { PushRequest, ServerSentDataEvent } from "./protocol";
import { applyNetworkDiffToStore } from "./sync-client-diff";
import type { ConnectEvent, SyncClientConfig } from "./sync-client-types";

export const hydrateStoreOnReconnect = <R extends UnknownRecord>({
  event,
  onConnected,
  onRemoteUpdate,
  onSpeculativeChanges,
  presenceType,
  stashedChanges,
  store,
}: {
  event: ConnectEvent<R>;
  onConnected: () => void;
  onRemoteUpdate?: SyncClientConfig<R>["onRemoteUpdate"];
  onSpeculativeChanges: (changes: RecordsDiff<R>) => void;
  presenceType: string | null;
  stashedChanges: RecordsDiff<R>;
  store: Store<R>;
}) => {
  let updates: RecordsDiff<R>["updated"] = {};
  store.mergeRemoteChanges(() => {
    const wipeDiff: NetworkDiff<R> = {};
    const wipeAll = event.hydrationType === "wipe_all";

    if (!wipeAll) {
      store.applyDiff(reverseRecordsDiff(stashedChanges), {
        runCallbacks: false,
        strict: false,
      });
    }

    for (const [id, record] of Object.entries(store.serialize("all"))) {
      const scope = store.schema.getType(record.typeName)?.scope;

      if (
        (wipeAll && scope === "document") ||
        record.typeName === presenceType
      ) {
        wipeDiff[id] = [RecordOpType.Remove];
      }
    }

    updates = applyNetworkDiffToStore(
      store,
      { ...wipeDiff, ...event.diff },
      { runCallbacks: true }
    ).updated;
    onConnected();

    const networkDiff = getNetworkDiff(stashedChanges);

    if (!networkDiff) {
      return;
    }

    const speculativeChanges = store.filterChangesByScope(
      store.extractingChanges(() => {
        applyNetworkDiffToStore(store, networkDiff, {
          runCallbacks: true,
          strict: false,
        });
      }),
      "document"
    );
    onSpeculativeChanges(speculativeChanges);
  });

  if (!onRemoteUpdate) return;
  for (const [id, [previous, next]] of Object.entries(updates)) {
    if (store.schema.getType(next.typeName)?.scope !== "document") continue;
    const local = stashedChanges.updated[id];
    onRemoteUpdate([local?.[0] ?? previous, next], !!local);
  }
};

export const rebaseStoreWithEvents = <R extends UnknownRecord>({
  diffs,
  onRemoteUpdate,
  pendingPushRequests,
  speculativeChanges,
  store,
  unsentDiff,
}: {
  diffs: ServerSentDataEvent<R>[];
  onRemoteUpdate?: SyncClientConfig<R>["onRemoteUpdate"];
  pendingPushRequests: PushRequest<R>[];
  speculativeChanges: RecordsDiff<R>;
  store: Store<R>;
  unsentDiff?: RecordsDiff<R>;
}): RecordsDiff<R> => {
  let nextSpeculativeChanges = speculativeChanges;
  const updates: { change: [R, R]; hasLocalPush: boolean }[] = [];

  store.mergeRemoteChanges(() => {
    store.applyDiff(reverseRecordsDiff(speculativeChanges), {
      runCallbacks: false,
      strict: false,
    });

    for (const diff of diffs) {
      if (diff.type === "patch") {
        const { updated } = applyNetworkDiffToStore(store, diff.diff, {
          runCallbacks: true,
        });
        if (onRemoteUpdate) {
          for (const [id, change] of Object.entries(updated)) {
            if (store.schema.getType(change[0].typeName)?.scope !== "document")
              continue;
            const hasLocalPush =
              !!speculativeChanges.updated[id] &&
              (!!unsentDiff?.updated[id] ||
                pendingPushRequests.some((push) => push.diff?.[id]));
            updates.push({ change, hasLocalPush });
          }
        }
        continue;
      }

      const request = pendingPushRequests[0];

      if (!request) {
        throw new Error(
          "Received push_result but there are no pending push requests"
        );
      }

      if (request.clientClock !== diff.clientClock) {
        throw new Error(
          "Received push_result for a push request that is not at the front of the queue"
        );
      }

      pendingPushRequests.shift();

      if (diff.action === "commit") {
        if (request.diff) {
          applyNetworkDiffToStore(store, request.diff, { runCallbacks: true });
        }
      } else if (diff.action !== "discard") {
        applyNetworkDiffToStore(store, diff.action.rebaseWithDiff, {
          runCallbacks: true,
        });
      }
    }

    nextSpeculativeChanges = store.extractingChanges(() => {
      for (const request of pendingPushRequests) {
        if (request.diff) {
          applyNetworkDiffToStore(store, request.diff, {
            runCallbacks: true,
            strict: false,
          });
        }
      }

      const unsent = unsentDiff ? getNetworkDiff(unsentDiff) : null;

      if (unsent) {
        applyNetworkDiffToStore(store, unsent, {
          runCallbacks: true,
          strict: false,
        });
      }
    });
  });

  for (const { change, hasLocalPush } of updates) {
    onRemoteUpdate?.(change, hasLocalPush);
  }
  return nextSpeculativeChanges;
};
