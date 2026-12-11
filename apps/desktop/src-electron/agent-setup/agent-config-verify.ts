import type { EditAction } from "./agent-config-edit.js";
import type { LoadedConfig } from "./agent-config-load.js";
import { entryIn, isCurrentEntry } from "./agent-config-state.js";
import { type AgentTarget, ENTRY_NAME, entryPath } from "./agent-targets.js";
import { type ConfigDocument, isPlainObject } from "./config-format.js";
import { structurallyEqual } from "./structural-equal.js";

// Re-parse the new text: everything outside the entry must be unchanged,
// and the entry must now be present and current, or gone.
export const verifyEdit = ({
  action,
  config,
  nextText,
  target,
  url,
}: {
  action: EditAction;
  config: Extract<LoadedConfig, { kind: "loaded" }>;
  nextText: string;
  target: AgentTarget;
  url: string;
}) => {
  const reparsed = config.format.parse(nextText, entryPath(target));

  if (!reparsed.ok) {
    return `Editing would break the file (${reparsed.message}); edit it by hand.`;
  }

  if (
    !structurallyEqual(
      withoutEntry(config.doc, target),
      withoutEntry(reparsed.value, target)
    )
  ) {
    return "Editing would change other settings in the file; edit it by hand.";
  }

  const entry = entryIn(reparsed.value, target);
  const intended =
    action === "add" ? isCurrentEntry(entry, url) : entry === undefined;

  if (!intended) {
    return "Couldn't update the entry safely; edit it by hand.";
  }

  const before = entryIn(config.doc, target);

  if (
    action === "add" &&
    isPlainObject(before) &&
    before.command === undefined
  ) {
    const untouched = (value: unknown) =>
      withoutKeys(value, [...target.ownedKeys, "enabled"]);

    if (!structurallyEqual(untouched(before), untouched(entry))) {
      return "Editing would change other fields of the entry; edit it by hand.";
    }
  }

  return null;
};

// A container that only held our entry counts the same as no container.
const withoutEntry = (doc: ConfigDocument, target: AgentTarget) => {
  const { [target.container]: container, ...rest } = doc;
  const others = withoutKeys(container, [ENTRY_NAME]);

  return isPlainObject(others) && Object.keys(others).length > 0
    ? { ...rest, [target.container]: others }
    : rest;
};

const withoutKeys = (value: unknown, keys: readonly string[]) => {
  if (!isPlainObject(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !keys.includes(key))
  );
};
