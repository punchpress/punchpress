import paper from "paper/dist/paper-core.js";

// WARNING: Paper has no active-scope getter, so ask a throwaway Tool. Skip the restore and an open path edit loses its outline or crashes (2026-12).
export const getActivePaperScope = (): { activate(): void } => {
  const probe = new (paper as any).Tool();
  const activeScope = probe._scope;
  probe.remove();
  return activeScope;
};
