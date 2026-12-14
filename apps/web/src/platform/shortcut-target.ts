import { shouldIgnoreGlobalShortcutTarget as engineShouldIgnoreGlobalShortcutTarget } from "@punchpress/engine";

export const shouldIgnoreGlobalShortcutTarget = (target: unknown) => {
  return engineShouldIgnoreGlobalShortcutTarget(target);
};
