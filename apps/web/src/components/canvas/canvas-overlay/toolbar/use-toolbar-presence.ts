import { useExitPresence } from "../../../../platform/use-element-exit-presence";

const EXIT_DURATION_MS = 80;

export interface SelectionToolbarPresenceState<TAction> {
  actions: TAction[];
  phase: "closing" | "open";
}

export const useSelectionToolbarPresence = <TAction>(
  actions: TAction[],
  stateKey: string
): SelectionToolbarPresenceState<TAction> | null => {
  const presence = useExitPresence(
    actions,
    actions.length > 0,
    stateKey,
    EXIT_DURATION_MS
  );

  if (!presence) {
    return null;
  }

  return {
    actions: presence.value,
    phase: presence.phase,
  };
};
