import type { AgentPresence, AgentSession } from "../session/agent-session";

const WALK_STEP_MS = 250;
const WALK_MAX_STOPS = 6;

interface PresenceState {
  presence: AgentPresence;
  walk: ReturnType<typeof setTimeout> | null;
}

const states = new WeakMap<AgentSession, PresenceState>();

export const markWorking = (
  session: AgentSession,
  nodeIds: readonly string[]
) => {
  const state = stateOf(session);
  update(session, state, {
    workingNodeIds: union(state.presence.workingNodeIds, nodeIds),
  });
};

export const finishNodes = (
  session: AgentSession,
  nodeIds: readonly string[]
) => {
  const state = stateOf(session);
  update(session, state, {
    workingNodeIds: state.presence.workingNodeIds.filter(
      (nodeId) => !nodeIds.includes(nodeId)
    ),
  });
};

export const walkPresence = (
  session: AgentSession,
  touchedNodeIds: readonly string[],
  frameIds: readonly string[]
) => {
  const state = stateOf(session);
  cancelWalk(state);
  update(session, state, {
    workingNodeIds: union(state.presence.workingNodeIds, frameIds),
  });

  const stops = touchedNodeIds.slice(0, WALK_MAX_STOPS);
  const step = (index: number) => {
    state.walk = null;
    const next = stops
      .slice(index)
      .findIndex((nodeId) => centerOf(session, nodeId));

    if (next === -1) {
      return;
    }

    const nodeId = stops[index + next] as string;
    update(session, state, {
      cursor: centerOf(session, nodeId),
      selectedNodeIds: [nodeId],
    });

    if (index + next + 1 < stops.length) {
      state.walk = setTimeout(() => step(index + next + 1), WALK_STEP_MS);
    }
  };

  step(0);
};

export const finishWorking = (session: AgentSession) => {
  const state = states.get(session);

  if (state) {
    cancelWalk(state);
    states.delete(session);
  }

  session.setPresence(null);
};

const stateOf = (session: AgentSession) => {
  let state = states.get(session);

  if (!state) {
    state = {
      presence: { cursor: null, selectedNodeIds: [], workingNodeIds: [] },
      walk: null,
    };
    states.set(session, state);
  }

  return state;
};

const update = (
  session: AgentSession,
  state: PresenceState,
  patch: Partial<AgentPresence>
) => {
  state.presence = {
    ...state.presence,
    ...patch,
    workingNodeIds: (
      patch.workingNodeIds ?? state.presence.workingNodeIds
    ).filter((nodeId) => session.editor.nodes.get(nodeId)),
  };
  session.setPresence(state.presence);
};

const cancelWalk = (state: PresenceState) => {
  if (state.walk) {
    clearTimeout(state.walk);
    state.walk = null;
  }
};

const centerOf = (session: AgentSession, nodeId: string) => {
  const bounds = session.editor.nodes.get(nodeId)
    ? session.editor.nodes.getWorldBounds(nodeId)
    : null;

  return bounds
    ? { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
    : null;
};

const union = (a: readonly string[], b: readonly string[]) => [
  ...new Set([...a, ...b]),
];
