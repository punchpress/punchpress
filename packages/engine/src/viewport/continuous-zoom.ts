import type { EditorStoreState } from "../document/state/store/editor-store-types";

export type ContinuousZoomOwner = "pinch" | "scrub" | "wheel";

export type ContinuousZoomEndReason =
  | "blur"
  | "discrete-zoom"
  | "edit"
  | "end"
  | "hidden"
  | "idle"
  | "pointer-down"
  | "unmount";

export interface ContinuousZoomSession {
  id: number;
  owner: ContinuousZoomOwner;
}

export interface ContinuousZoomState {
  active: ContinuousZoomSession | null;
  exactRenderRevision: number;
  lastEndReason: ContinuousZoomEndReason | null;
  listeners: Set<() => void>;
  nextId: number;
}

export const createContinuousZoomState = (): ContinuousZoomState => ({
  active: null,
  exactRenderRevision: 0,
  lastEndReason: null,
  listeners: new Set(),
  nextId: 1,
});

export const beginContinuousZoom = (
  state: ContinuousZoomState,
  owner: ContinuousZoomOwner
): ContinuousZoomSession => {
  if (state.active?.owner === owner) {
    return state.active;
  }

  if (state.active) {
    endContinuousZoom(state, state.active, "end");
  }

  const session = { id: state.nextId, owner };

  state.nextId += 1;
  state.active = session;
  notify(state);

  return session;
};

export const endContinuousZoom = (
  state: ContinuousZoomState,
  session: ContinuousZoomSession | null,
  reason: ContinuousZoomEndReason
) => {
  if (!(session && state.active?.id === session.id)) {
    return false;
  }

  state.active = null;
  state.exactRenderRevision += 1;
  state.lastEndReason = reason;
  notify(state);

  return true;
};

export const interruptContinuousZoom = (
  state: ContinuousZoomState,
  reason: ContinuousZoomEndReason
) => {
  return endContinuousZoom(state, state.active, reason);
};

export const subscribeContinuousZoom = (
  state: ContinuousZoomState,
  listener: () => void
) => {
  state.listeners.add(listener);

  return () => {
    state.listeners.delete(listener);
  };
};

export const isEditingStoreChange = (
  state: EditorStoreState,
  previousState: EditorStoreState
) => {
  return (
    state.nodes !== previousState.nodes ||
    state.editingNodeId !== previousState.editingNodeId ||
    state.pathEditingNodeId !== previousState.pathEditingNodeId ||
    state.focusedGroupId !== previousState.focusedGroupId ||
    state.activeTool !== previousState.activeTool
  );
};

const notify = (state: ContinuousZoomState) => {
  for (const listener of state.listeners) {
    listener();
  }
};
