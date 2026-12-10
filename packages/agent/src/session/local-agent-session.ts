import type { Editor } from "@punchpress/engine";
import { InstancePresenceRecordType } from "@punchpress/punch-schema";
import type { AgentIdentity } from "../agent-context";
import type { AgentSession } from "./agent-session";

// tldraw `USER_COLORS`.
const AGENT_COLORS = [
  "#FF802B",
  "#EC5E41",
  "#F2555A",
  "#F04F88",
  "#E34BA9",
  "#BD54C6",
  "#9D5BD2",
  "#7B66DC",
  "#02B1CC",
  "#11B3A3",
  "#39B178",
  "#55B467",
];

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
  const color = agent.color ?? agentColor(agent.id);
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

const agentColor = (agentId: string) => {
  let hash = 0;

  for (const char of agentId) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }

  return AGENT_COLORS[Math.abs(hash) % AGENT_COLORS.length] as string;
};
