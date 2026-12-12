import type { DesktopAgentConfigState } from "@punchpress/desktop-ipc";
import type { LoadedConfig } from "./agent-config-load.js";
import { type AgentTarget, entryPath } from "./agent-targets.js";
import { type ConfigDocument, getAt, isPlainObject } from "./config-format.js";

export const entryIn = (doc: ConfigDocument, target: AgentTarget) => {
  return getAt(doc, entryPath(target));
};

// Current means the agent would reach this server: same URL, not disabled,
// and not a stdio entry that happens to carry a url.
export const isCurrentEntry = (entry: unknown, url: string) => {
  return (
    isPlainObject(entry) &&
    entry.command === undefined &&
    entry.enabled !== false &&
    normalizeUrl(entry.url ?? entry.serverUrl) === normalizeUrl(url)
  );
};

// One state across every file an agent reads; a broken file wins.
export const configStateOf = (
  target: AgentTarget,
  configs: LoadedConfig[],
  url: string
): DesktopAgentConfigState => {
  const broken = configs.find(
    (config): config is Exclude<LoadedConfig, { kind: "loaded" }> =>
      config.kind !== "loaded"
  );

  if (broken) {
    return { kind: broken.kind, message: broken.message };
  }

  const entries = configs
    .flatMap((config) =>
      config.kind === "loaded" ? [entryIn(config.doc, target)] : []
    )
    .filter((entry) => entry !== undefined);

  if (entries.length === 0) {
    return { kind: "absent" };
  }

  return {
    current: entries.some((entry) => isCurrentEntry(entry, url)),
    kind: "added",
  };
};

const TRAILING_SLASHES = /\/+$/;

const normalizeUrl = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  try {
    const parsed = new URL(value);

    if (parsed.hostname === "localhost") {
      parsed.hostname = "127.0.0.1";
    }

    return parsed.href.replace(TRAILING_SLASHES, "");
  } catch {
    return value;
  }
};
