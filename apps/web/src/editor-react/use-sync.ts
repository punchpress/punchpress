import {
  createPresenceState,
  type Editor,
  type PresenceUser,
} from "@punchpress/engine";
import type { PunchRecord } from "@punchpress/punch-schema";
import {
  ClientWebSocketAdapter,
  SyncClient,
  SyncErrorCloseEventReason,
} from "@punchpress/sync-core";
import { useEffect, useState } from "react";

export type SyncStatus =
  | { status: "loading" }
  | { status: "synced-remote"; connectionStatus: "online" | "offline" }
  | { status: "error"; error: SyncFailure };

export interface SyncFailure {
  // The room and this client disagree on the schema; a reload loads the
  // build the room speaks (design decision 4).
  needsReload: boolean;
  reason: string;
}

// tldraw `sync/src/useSync.ts`, over an editor the caller already made (its
// asset store is fixed at construction, so `assets` lives there): connects
// the editor's store to the room at `uri` and pushes the person's presence.
// `sessionId` should stay the same across StrictMode remounts so the room
// sees one session, not two.
export const useSync = ({
  editor,
  sessionId,
  uri,
  userInfo,
}: {
  editor: Editor;
  sessionId: string;
  uri: string;
  userInfo: PresenceUser;
}): SyncStatus => {
  const [state, setState] = useState<SyncStatus>({ status: "loading" });
  const { color, id, name } = userInfo;

  useEffect(() => {
    setState({ status: "loading" });
    const socket = new ClientWebSocketAdapter<PunchRecord>(() => {
      const url = new URL(uri);
      url.searchParams.set("sessionId", sessionId);
      return url.toString();
    });
    let loaded = false;
    const onConnection = () => {
      if (loaded) {
        setState({
          connectionStatus:
            socket.connectionStatus === "online" ? "online" : "offline",
          status: "synced-remote",
        });
      }
    };
    const unsubscribe = socket.onStatusChange(onConnection);
    const client = new SyncClient({
      // A text edit keeps a history step open for the whole session; holding
      // remote patches that long would starve the person, so only gestures
      // hold them.
      isBusy: () => editor.hasOpenHistoryStep && !editor.editingNodeId,
      onAfterConnect: () => {
        // Painted pixels reach the room at an idle checkpoint (decision 7).
        editor.setRasterCheckpoints(true);
        loaded = true;
        onConnection();
      },
      onLoad: () => undefined,
      onSyncError: (reason) => {
        console.error("sync error", reason);
        setState({ error: toFailure(reason), status: "error" });
        socket.close();
      },
      presence: createPresenceState(editor, { color, id, name }),
      socket,
      store: editor.store,
    });

    return () => {
      editor.setRasterCheckpoints(false);
      unsubscribe();
      client.close();
      socket.close();
    };
  }, [color, editor, id, name, sessionId, uri]);

  return state;
};

const toFailure = (reason: string): SyncFailure => ({
  needsReload:
    reason === SyncErrorCloseEventReason.CLIENT_TOO_OLD ||
    reason === SyncErrorCloseEventReason.SERVER_TOO_OLD,
  reason,
});
