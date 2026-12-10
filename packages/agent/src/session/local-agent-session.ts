import { type Editor, getCollaboratorColor } from "@punchpress/engine";
import { InstancePresenceRecordType } from "@punchpress/punch-schema";
import type { AgentIdentity } from "../agent-context";
import type { AgentSession } from "./agent-session";

const sessionsByEditor = new WeakMap<Editor, Map<string, AgentSession>>();

// The no-room path: the agent writes into the live editor as a remote
// source, so the person's undo stack never sees it. One session per agent
// per editor, so presence state (the cursor walk) survives across calls.
export const createLocalAgentSession = (
  editor: Editor,
  agent: AgentIdentity
): AgentSession => {
  let sessions = sessionsByEditor.get(editor);

  if (!sessions) {
    sessions = new Map();
    sessionsByEditor.set(editor, sessions);
  }

  const existing = sessions.get(agent.id);

  if (existing) {
    return existing;
  }

  const presenceId = InstancePresenceRecordType.createId(agent.id);
  const color = agent.color ?? getCollaboratorColor(agent.id);
  const commit = (write: () => void) => editor.store.mergeRemoteChanges(write);

  const session: AgentSession = {
    commit,
    editor,
    getPersonSelection: () => editor.selectedNodeIds,
    setPresence: (presence) => {
      if (!presence) {
        if (editor.store.has(presenceId)) {
          commit(() => editor.store.remove([presenceId]));
        }
        return;
      }

      const record = InstancePresenceRecordType.create({
        ...presence,
        color,
        id: presenceId,
        kind: "agent",
        lastActivityTimestamp: Date.now(),
        userId: agent.id,
        userName: agent.name,
      });
      commit(() => editor.store.put([record]));
    },
  };

  sessions.set(agent.id, session);
  return session;
};
