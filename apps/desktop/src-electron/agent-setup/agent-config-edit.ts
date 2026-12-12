import path from "node:path";
import type {
  DesktopAgentEditResult,
  DesktopAgentId,
} from "@punchpress/desktop-ipc";
import { fileToWrite, loadConfig } from "./agent-config-load.js";
import { entryIn, isCurrentEntry } from "./agent-config-state.js";
import { verifyEdit } from "./agent-config-verify.js";
import {
  AGENT_TARGETS,
  type AgentTarget,
  type ConfigFile,
  entryPath,
} from "./agent-targets.js";
import { writeConfigFile } from "./config-file-write.js";
import {
  type ConfigDocument,
  type EntryChange,
  isPlainObject,
} from "./config-format.js";

export type EditAction = "add" | "remove";

export interface EditRequest {
  action: EditAction;
  agentId: DesktopAgentId;
  backupDir: string;
  home: string;
  url: string;
}

// One initial attempt plus two retries when an agent rewrites its config
// between our read and our rename.
const ATTEMPTS = 3;

// Add writes one file; Remove clears every file the agent reads.
export const editAgentConfig = async (
  request: EditRequest
): Promise<DesktopAgentEditResult> => {
  const target = AGENT_TARGETS[request.agentId];
  const files =
    request.action === "add"
      ? [await fileToWrite(request.home, target)]
      : target.configFiles;

  for (const file of files) {
    const filePath = path.join(request.home, file.path);
    const result = await serializedPerFile(filePath, () =>
      editFile(request, target, file)
    );

    if (!result.ok) {
      return result;
    }
  }

  return { ok: true };
};

const editFile = async (
  request: EditRequest,
  target: AgentTarget,
  file: ConfigFile
): Promise<DesktopAgentEditResult> => {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const config = await loadConfig(request.home, target, file);

    if (config.kind !== "loaded") {
      return { message: config.message, ok: false };
    }

    const change = planChange(target, config.doc, request);

    if (!change) {
      return { ok: true };
    }

    const next = config.format.write(config.text, entryPath(target), change);

    if (!next.ok) {
      return next;
    }

    const refusal = verifyEdit({
      action: request.action,
      config,
      nextText: next.value,
      target,
      url: request.url,
    });

    if (refusal) {
      return { message: refusal, ok: false };
    }

    const written = await writeConfigFile({
      backup: { dir: request.backupDir, prefix: request.agentId },
      original: config.original,
      realPath: config.realPath,
      text: `${config.bom}${next.value}`,
    });

    if (written.kind === "written") {
      return { ok: true };
    }

    if (written.kind === "failed") {
      return { message: written.message, ok: false };
    }
  }

  return {
    message: `${target.name} kept changing its config; try again.`,
    ok: false,
  };
};

// null when the file already says what was asked.
const planChange = (
  target: AgentTarget,
  doc: ConfigDocument,
  { action, url }: EditRequest
): EntryChange | null => {
  const entry = entryIn(doc, target);

  if (action === "remove") {
    return entry === undefined ? null : { kind: "remove" };
  }

  if (isCurrentEntry(entry, url)) {
    return null;
  }

  // A stdio entry or junk under our name is replaced whole.
  if (!isPlainObject(entry) || entry.command !== undefined) {
    return { entry: target.entry(url), kind: "put" };
  }

  return { fields: ownedFields(target, entry, url), kind: "patch" };
};

const ownedFields = (
  target: AgentTarget,
  entry: Record<string, unknown>,
  url: string
) => {
  const desired = target.entry(url);
  const fields: Record<string, unknown> = Object.fromEntries(
    target.ownedKeys.map((key) => [key, desired[key]])
  );

  if (entry.enabled === false && !("enabled" in fields)) {
    fields.enabled = undefined;
  }

  return fields;
};

const queues = new Map<string, Promise<unknown>>();

// Overlapping IPC calls must not interleave read-modify-write on one file.
const serializedPerFile = <T>(filePath: string, run: () => Promise<T>) => {
  const previous = queues.get(filePath) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(run);

  queues.set(filePath, next);
  next
    .finally(() => {
      if (queues.get(filePath) === next) {
        queues.delete(filePath);
      }
    })
    .catch(() => undefined);

  return next;
};
