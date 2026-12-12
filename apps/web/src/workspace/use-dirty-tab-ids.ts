import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { WorkspaceTab } from "./workspace-types";

// Untitled file tabs stay dirty until saved; the scratchpad autosaves and a
// room tab lives in its room.
const getTabIsDirty = (tab: WorkspaceTab) => {
  if (tab.kind !== "file") {
    return false;
  }

  return tab.editor.isDirty || !tab.fileHandle;
};

// Re-renders only when a tab's dirty state flips, not on every document edit.
// Every file tab is observed so async work finishing after a tab switch still
// updates its dirty state.
export const useDirtyTabIds = (tabs: readonly WorkspaceTab[]) => {
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribers = tabs
        .filter((tab) => tab.kind === "file")
        .map((tab) => tab.editor.subscribeDirtyState(listener));

      return () => {
        for (const unsubscribe of unsubscribers) {
          unsubscribe();
        }
      };
    },
    [tabs]
  );
  const getSnapshot = () => {
    return tabs
      .filter(getTabIsDirty)
      .map((tab) => tab.id)
      .join("|");
  };

  const dirtyTabKey = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(() => new Set(dirtyTabKey.split("|")), [dirtyTabKey]);
};
