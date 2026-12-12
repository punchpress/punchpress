import { getCollaboratorState } from "@punchpress/engine";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

// tldraw `collaboratorCheckIntervalMs`.
const STATE_CHECK_MS = 1200;

// Collaborators that are not inactive. Presence records live in the record
// store, so this subscribes to presence-scope changes only, and re-checks
// on a clock so a collaborator who went quiet drops out.
export const useCollaborators = () => {
  const editor = useEditor();
  const subscribe = useCallback(
    (onChange: () => void) =>
      editor.store.listen(onChange, { scope: "presence" }),
    [editor]
  );
  useSyncExternalStore(subscribe, () => editor.store.getRecords());
  const [, setTick] = useState(0);
  const collaborators = editor.getCollaborators();
  const hasCollaborators = collaborators.length > 0;

  useEffect(() => {
    if (!hasCollaborators) {
      return;
    }
    const timer = setInterval(
      () => setTick((tick: number) => tick + 1),
      STATE_CHECK_MS
    );
    return () => clearInterval(timer);
  }, [hasCollaborators]);

  const now = Date.now();

  return collaborators.filter(
    (presence: Parameters<typeof getCollaboratorState>[0]) =>
      getCollaboratorState(presence, now) !== "inactive"
  );
};
