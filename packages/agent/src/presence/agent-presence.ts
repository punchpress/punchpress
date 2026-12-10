import type { Editor } from "@punchpress/engine";
import {
  type AgentPresenceRecord,
  AgentPresenceRecordType,
} from "@punchpress/punch-schema";
import type { AgentIdentity } from "../agent-context";

// Presence older than this is stale: an agent that crashed without
// `finish_working` stops shimmering on its own.
export const AGENT_PRESENCE_TTL_MS = 2 * 60 * 1000;

const presenceId = (agent: AgentIdentity) => `agent-presence:${agent.id}`;

// Paper's start-working on nodes and Cape's implicit "at work on a page":
// reads and writes both keep the agent's presence alive.
export const touchAgentPresence = (
  editor: Editor,
  agent: AgentIdentity,
  nodeIds: readonly string[] = []
) => {
  const current = editor.store.get<AgentPresenceRecord>(presenceId(agent));
  const record = AgentPresenceRecordType.create({
    id: presenceId(agent),
    lastActiveAt: Date.now(),
    name: agent.name,
    nodeIds: [...new Set([...(current?.nodeIds ?? []), ...nodeIds])],
  });
  editor.store.mergeRemoteChanges(() => editor.store.put([record]));
};

export const finishAgentPresence = (editor: Editor, agent: AgentIdentity) => {
  if (editor.store.has(presenceId(agent))) {
    editor.store.mergeRemoteChanges(() => editor.store.remove([presenceId(agent)]));
  }
};

export const getActiveAgentPresence = (editor: Editor, now = Date.now()) =>
  Object.values(editor.store.getRecords()).filter(
    (record): record is AgentPresenceRecord =>
      record.typeName === "agent-presence" &&
      now - record.lastActiveAt < AGENT_PRESENCE_TTL_MS
  );
