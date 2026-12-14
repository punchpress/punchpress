import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { WorkspaceTab } from "./workspace-types";

const getTabIsDirty = (tab: WorkspaceTab) => {
  if (tab.kind !== "file") {
    return false;
  }

  return tab.editor.document.isDirty || !tab.fileHandle;
};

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
