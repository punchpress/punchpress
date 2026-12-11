import { access } from "node:fs/promises";
import path from "node:path";
import type { AgentTarget, ConfigFile } from "./agent-targets.js";
import { entryPath } from "./agent-targets.js";
import {
  type ConfigFileSnapshot,
  readConfigFile,
  splitBom,
} from "./config-file-read.js";
import {
  CONFIG_FORMATS,
  type ConfigDocument,
  type ConfigFormat,
  isPlainObject,
} from "./config-format.js";

export type LoadedConfig =
  | { kind: "unreadable"; message: string }
  | { kind: "invalid"; message: string }
  | {
      bom: string;
      doc: ConfigDocument;
      format: ConfigFormat;
      kind: "loaded";
      original: ConfigFileSnapshot | null;
      realPath: string;
      text: string;
    };

export const loadConfig = async (
  home: string,
  target: AgentTarget,
  file: ConfigFile
): Promise<LoadedConfig> => {
  const read = await readConfigFile(path.join(home, file.path));

  if (read.kind === "unreadable") {
    return read;
  }

  const format = CONFIG_FORMATS[file.format];
  const { bom, text } = splitBom(read.original?.raw ?? "");
  const parsed = format.parse(text, entryPath(target));

  if (!parsed.ok) {
    return { kind: "invalid", message: parsed.message };
  }

  const container = parsed.value[target.container];

  if (container !== undefined && !isPlainObject(container)) {
    return {
      kind: "invalid",
      message: `"${target.container}" is not an object.`,
    };
  }

  return {
    bom,
    doc: parsed.value,
    format,
    kind: "loaded",
    original: read.original,
    realPath: read.realPath,
    text,
  };
};

// Add writes the first config file that exists, else the last listed.
export const fileToWrite = async (home: string, target: AgentTarget) => {
  for (const file of target.configFiles) {
    if (await exists(path.join(home, file.path))) {
      return file;
    }
  }

  return target.configFiles.at(-1) as ConfigFile;
};

export const exists = async (filePath: string) => {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
};
