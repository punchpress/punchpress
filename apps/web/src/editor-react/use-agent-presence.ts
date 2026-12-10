import { getActiveAgentPresence } from "@punchpress/agent";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

const STALE_CHECK_MS = 30_000;

// Presence records live in the record store, not the session store, so
// this subscribes to presence-scope changes only.
export const useAgentPresence = () => {
  const editor = useEditor();
  const subscribe = useCallback(
    (onChange: () => void) =>
      editor.store.listen(onChange, { scope: "presence" }),
    [editor]
  );
  useSyncExternalStore(subscribe, () => editor.store.getRecords());
  const [, setTick] = useState(0);
  const presence = getActiveAgentPresence(editor, Date.now());
  const hasPresence = presence.length > 0;

  // Re-render so an agent that vanished without finishing stops shimmering.
  useEffect(() => {
    if (!hasPresence) {
      return;
    }
    const timer = setInterval(
      () => setTick((tick) => tick + 1),
      STALE_CHECK_MS
    );
    return () => clearInterval(timer);
  }, [hasPresence]);

  return presence;
};
