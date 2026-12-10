import { getActiveAgentPresence } from "@punchpress/agent";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

const STALE_CHECK_MS = 30_000;

// Presence records live in the record store, not the session store, so
// this subscribes to presence-scope changes only.
export const useAgentPresence = () => {
  const editor = useEditor();
  const records = useSyncExternalStore(
    (onChange) => editor.store.listen(onChange, { scope: "presence" }),
    () => editor.store.getRecords()
  );
  const [now, setNow] = useState(() => Date.now());
  const presence = getActiveAgentPresence(editor, now);
  const hasPresence = presence.length > 0;

  // Re-check so an agent that vanished without finishing stops shimmering.
  useEffect(() => {
    if (!hasPresence) {
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), STALE_CHECK_MS);
    return () => clearInterval(timer);
  }, [hasPresence]);

  return records ? presence : [];
};
