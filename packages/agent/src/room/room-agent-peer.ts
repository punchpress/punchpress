import {
  Editor,
  getCollaboratorColor,
  type PunchAssetStore,
} from "@punchpress/engine";
import {
  type InstancePresenceRecord,
  InstancePresenceRecordType,
  type PunchRecord,
} from "@punchpress/punch-schema";
import {
  InMemorySocketPair,
  type SocketRoom,
  SyncClient,
} from "@punchpress/sync-core";
import type { AgentIdentity } from "../agent-context";
import type { AgentPresence, AgentSession } from "../session/agent-session";

export interface RoomAgentPeer {
  session: AgentSession;
  // Resolves once the room hydrated the peer's editor.
  ready: Promise<void>;
  close(): void;
}

// In-memory sockets cost nothing to send on, so pushes go out right away.
const PEER_FPS = 1000;

// tldraw runs its agent kit inside a client editor; on the server the agent
// gets one: a headless editor synced to the room over an in-memory socket.
// Its writes are pushes from its own session, so the room orders them
// against people's edits instead of racing them.
export const createRoomAgentPeer = ({
  agent,
  assets,
  room,
}: {
  agent: AgentIdentity;
  assets?: PunchAssetStore;
  room: SocketRoom<PunchRecord>;
}): RoomAgentPeer => {
  const editor = new Editor({ assets });
  const presence = createAgentPresence(agent);
  const sessionId = `agent-${agent.id}-${crypto.randomUUID()}`;
  const pair = new InMemorySocketPair(room, sessionId);
  let resolveReady: () => void;
  let rejectReady: (error: Error) => void;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  const client = new SyncClient({
    fps: PEER_FPS,
    onAfterConnect: () => resolveReady(),
    onLoad: () => undefined,
    onSyncError: (reason) =>
      rejectReady(new Error(`Room refused the agent: ${reason}`)),
    presence,
    socket: pair.clientSocket,
    store: editor.store,
  });
  pair.connect();

  const session: AgentSession = {
    commit: (write) => editor.run(write, { history: "ignore" }),
    editor,
    getPersonSelection: () => latestPerson(editor)?.selectedNodeIds ?? [],
    setPresence: (next) => presence.set(next),
    settle: () => client.flush(),
  };

  return {
    // Removed now, not after the reconnect grace a dropped socket gets:
    // a closed agent will not come back on this session.
    close: () => {
      client.close();
      room.closeSession(sessionId);
    },
    ready,
    session,
  };
};

// The sync protocol has no presence remove op (tldraw neither), so a
// finished agent pushes an empty presence; the room drops it on close.
const createAgentPresence = (agent: AgentIdentity) => {
  const listeners = new Set<() => void>();
  let record: InstancePresenceRecord | null = null;

  return {
    get: () => record,
    set: (next: AgentPresence | null) => {
      record = InstancePresenceRecordType.create({
        ...(next ?? { cursor: null, selectedNodeIds: [], workingNodeIds: [] }),
        color: agent.color ?? getCollaboratorColor(agent.id),
        id: InstancePresenceRecordType.createId(agent.id),
        kind: "agent",
        lastActivityTimestamp: Date.now(),
        userId: agent.id,
        userName: agent.name,
      });

      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

// "This" means what the most recently active person has selected.
const latestPerson = (editor: Editor) =>
  editor
    .getCollaborators()
    .filter((presence) => presence.kind === "person")
    .sort(
      (a, b) => (b.lastActivityTimestamp ?? 0) - (a.lastActivityTimestamp ?? 0)
    )[0];
