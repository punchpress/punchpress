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
  needsReload: boolean;
  reason: string;
}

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
      onRemoteUpdate: editor.history.rebaseChange,
      isBusy: () =>
        editor.history.hasOpenStep && !editor.tools.textEditing.nodeId,
      onAfterConnect: () => {
        editor.collaboration.setRasterCheckpoints(true);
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
      editor.collaboration.setRasterCheckpoints(false);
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
