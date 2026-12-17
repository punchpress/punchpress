import { type Editor, getCollaboratorColor } from "@punchpress/engine";
import { InstancePresenceRecordType } from "@punchpress/punch-schema";
import type { AgentIdentity } from "../agent-context";
import type { AgentSession } from "./agent-session";

const sessionsByEditor = new WeakMap<Editor, Map<string, AgentSession>>();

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

  const session: AgentSession = {
    commit: (write) => {
      editor.store.mergeRemoteChanges(() => {
        const { updated } = editor.store.extractingChanges(write);
        for (const change of Object.values(updated)) {
          editor.history.rebaseChange(change, false);
        }
      });
    },
    editor,
    getPersonSelection: () => editor.selection.ids,
    setPresence: (presence) => {
      if (!presence) {
        if (editor.store.has(presenceId)) {
          editor.store.mergeRemoteChanges(() =>
            editor.store.remove([presenceId])
          );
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
      editor.store.mergeRemoteChanges(() => editor.store.put([record]));
    },
  };

  sessions.set(agent.id, session);
  return session;
};
