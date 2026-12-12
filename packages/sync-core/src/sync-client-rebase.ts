import {
  type RecordsDiff,
  reverseRecordsDiff,
  type Store,
  type UnknownRecord,
} from "@punchpress/store";
import { getNetworkDiff, type NetworkDiff, RecordOpType } from "./diff";
import type { PushRequest, ServerSentDataEvent } from "./protocol";
import { applyNetworkDiffToStore } from "./sync-client-diff";
import type { ConnectEvent } from "./sync-client-types";

export const hydrateStoreOnReconnect = <R extends UnknownRecord>({
  event,
  onConnected,
  onSpeculativeChanges,
  presenceType,
  stashedChanges,
  store,
}: {
  event: ConnectEvent<R>;
  onConnected: () => void;
  onSpeculativeChanges: (changes: RecordsDiff<R>) => void;
  presenceType: string | null;
  stashedChanges: RecordsDiff<R>;
  store: Store<R>;
}) => {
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

    applyNetworkDiffToStore(
      store,
      { ...wipeDiff, ...event.diff },
      { runCallbacks: true }
    );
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
};

export const rebaseStoreWithEvents = <R extends UnknownRecord>({
  diffs,
  pendingPushRequests,
  speculativeChanges,
  store,
  unsentDiff,
}: {
  diffs: ServerSentDataEvent<R>[];
  pendingPushRequests: PushRequest<R>[];
  speculativeChanges: RecordsDiff<R>;
  store: Store<R>;
  unsentDiff?: RecordsDiff<R>;
}): RecordsDiff<R> => {
  let nextSpeculativeChanges = speculativeChanges;

  store.mergeRemoteChanges(() => {
    store.applyDiff(reverseRecordsDiff(speculativeChanges), {
      runCallbacks: false,
      strict: false,
    });

    for (const diff of diffs) {
      if (diff.type === "patch") {
        applyNetworkDiffToStore(store, diff.diff, { runCallbacks: true });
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

  return nextSpeculativeChanges;
};
