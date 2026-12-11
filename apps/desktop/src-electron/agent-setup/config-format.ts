import type { ConfigFormatId } from "./agent-targets.js";
import { jsonConfigFormat } from "./json-config-format.js";
import { tomlConfigFormat } from "./toml-config-format.js";

export type Outcome<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

export type ConfigDocument = Record<string, unknown>;

// `put` replaces the whole entry; `patch` sets (or, when undefined, deletes)
// single fields of an existing entry and leaves the rest alone.
export type EntryChange =
  | { kind: "remove" }
  | { kind: "put"; entry: Record<string, unknown> }
  | { kind: "patch"; fields: Record<string, unknown> };

// Formats see text without a BOM. `path` is `[container, entryName]`.
export interface ConfigFormat {
  parse: (text: string, path: readonly string[]) => Outcome<ConfigDocument>;
  write: (
    text: string,
    path: readonly string[],
    change: EntryChange
  ) => Outcome<string>;
}

export const CONFIG_FORMATS: Record<ConfigFormatId, ConfigFormat> = {
  json: jsonConfigFormat({ jsonc: false }),
  jsonc: jsonConfigFormat({ jsonc: true }),
  toml: tomlConfigFormat,
};

export const detectEol = (text: string) =>
  text.includes("\r\n") ? "\r\n" : "\n";

export const isPlainObject = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
};

export const getAt = (value: unknown, path: readonly string[]) => {
  let node = value;

  for (const key of path) {
    node = isPlainObject(node) ? node[key] : undefined;
  }

  return node;
};
