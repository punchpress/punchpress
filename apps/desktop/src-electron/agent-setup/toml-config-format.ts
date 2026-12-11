import { parse, stringify, TomlError } from "smol-toml";
import {
  type ConfigFormat,
  detectEol,
  type EntryChange,
  getAt,
} from "./config-format.js";
import {
  assignedKey,
  COMMENT_LINE,
  sameKeyPath,
  scanTomlLines,
  startsWithKeyPath,
  type TomlLine,
} from "./toml-lines.js";

// TOML has no comment-preserving editor, so edits are line-level: the entry's
// `[a.b]` table and its `[a.b.*]` subtables are cut, a fresh table is
// appended, or single `key = value` lines are rewritten in place.
export const tomlConfigFormat: ConfigFormat = {
  parse: (text) => {
    try {
      return { ok: true, value: parse(text) };
    } catch (error) {
      const line = error instanceof TomlError ? ` on line ${error.line}` : "";

      return { message: `Invalid TOML${line}.`, ok: false };
    }
  },
  write: (text, path, change) => {
    const lines = scanTomlLines(text);
    const sections = splitSections(lines, path);

    if (!sections.hasMainTable && getAt(parse(text), path) !== undefined) {
      return {
        message: `The ${path.join(".")} entry is written as dotted keys or an inline table; edit it by hand.`,
        ok: false,
      };
    }

    const eol = detectEol(text);

    return {
      ok: true,
      value: applyChange({ eol, lines, sections }, path, change),
    };
  },
};

interface Sections {
  hasMainTable: boolean;
  // Each line's owner: the entry's main table, one of its subtables, or other.
  owner: ("main" | "sub" | "other")[];
}

const splitSections = (
  lines: TomlLine[],
  path: readonly string[]
): Sections => {
  const owner: Sections["owner"] = [];
  let current: Sections["owner"][number] = "other";
  let hasMainTable = false;

  for (const [index, line] of lines.entries()) {
    if (line.header) {
      const next = headerOwner(line.header, path);

      // Comments directly above the next table describe that table.
      if (current !== "other" && next === "other") {
        for (
          let back = index - 1;
          back >= 0 && COMMENT_LINE.test(lines[back]?.text ?? "");
          back -= 1
        ) {
          owner[back] = "other";
        }
      }

      current = next;
      hasMainTable ||= next === "main";
    }

    owner.push(current);
  }

  return { hasMainTable, owner };
};

const headerOwner = (header: string[], path: readonly string[]) => {
  if (sameKeyPath(header, path)) {
    return "main";
  }

  return startsWithKeyPath(header, path) ? "sub" : "other";
};

const applyChange = (
  {
    eol,
    lines,
    sections,
  }: { eol: string; lines: TomlLine[]; sections: Sections },
  path: readonly string[],
  change: EntryChange
) => {
  if (change.kind === "patch" && sections.hasMainTable) {
    return patchMainTable(lines, sections, change.fields, eol);
  }

  const kept = lines
    .filter((_, index) => sections.owner[index] === "other")
    .map((line) => line.text);
  const entryEndsFile = sections.owner.at(-1) !== "other";
  const remaining = entryEndsFile
    ? trimTrailingBlankLines(kept)
    : kept.join("\n");

  if (change.kind === "remove") {
    return remaining;
  }

  const entry =
    change.kind === "put"
      ? change.entry
      : Object.fromEntries(
          Object.entries(change.fields).filter(
            ([, value]) => value !== undefined
          )
        );
  const body = stringify(entry).trimEnd().replaceAll("\n", eol);
  const block = `[${path.join(".")}]${eol}${body}${eol}`;

  if (remaining.trim() === "") {
    return block;
  }

  return `${remaining}${remaining.endsWith("\n") ? eol : `${eol}${eol}`}${block}`;
};

// Rewrites only the owned `key = value` lines of the entry's main table.
const patchMainTable = (
  lines: TomlLine[],
  sections: Sections,
  fields: Record<string, unknown>,
  eol: string
) => {
  const pending = new Map(Object.entries(fields));
  const output: string[] = [];

  for (const [index, line] of lines.entries()) {
    const key = sections.owner[index] === "main" ? assignedKey(line) : null;

    if (key !== null && pending.has(key)) {
      const value = pending.get(key);
      pending.delete(key);

      if (value !== undefined) {
        output.push(
          `${assignment(key, value)}${line.text.endsWith("\r") ? "\r" : ""}`
        );
      }
      continue;
    }

    output.push(line.text);

    if (line.header && sections.owner[index] === "main") {
      output.push(...insertedAssignments(fields, lines, sections, eol));
    }
  }

  return output.join("\n");
};

// Owned keys the main table lacks go right under its header.
const insertedAssignments = (
  fields: Record<string, unknown>,
  lines: TomlLine[],
  sections: Sections,
  eol: string
) => {
  const present = new Set(
    lines
      .filter((_, index) => sections.owner[index] === "main")
      .map(assignedKey)
  );
  const carriage = eol === "\r\n" ? "\r" : "";

  return Object.entries(fields)
    .filter(([key, value]) => value !== undefined && !present.has(key))
    .map(([key, value]) => `${assignment(key, value)}${carriage}`);
};

const assignment = (key: string, value: unknown) =>
  stringify({ [key]: value }).trim();

// Removing the last table leaves the file ending in one newline, so an
// appended-then-removed entry restores the original bytes.
const trimTrailingBlankLines = (lines: string[]) => {
  const end = lines.findLastIndex((line) => line.trim() !== "");

  return end === -1 ? "" : `${lines.slice(0, end + 1).join("\n")}\n`;
};
