import paper from "paper/dist/paper-core.js";

export const getActivePaperScope = (): { activate(): void } => {
  const probe = new (paper as any).Tool();
  const activeScope = probe._scope;
  probe.remove();
  return activeScope;
};
