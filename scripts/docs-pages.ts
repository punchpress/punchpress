import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export const ROOT_DIR = resolve(import.meta.dir, "..");
export const DOCS_DIR = join(ROOT_DIR, "docs");

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const LINE_SPLIT_PATTERN = /\r?\n/;
const FRONTMATTER_KEY_PATTERN = /^[a-zA-Z0-9_-]+:/;
const INDENTED_LINE_PATTERN = /^\s+/;
const LIST_ITEM_PATTERN = /^\s*-\s+/;
const SURROUNDING_QUOTES_PATTERN = /^["']|["']$/g;

interface Frontmatter {
  readWhen: string[];
  summary: string;
}

export const collectMarkdownFiles = (dir: string): string[] => {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectMarkdownFiles(fullPath));
    } else if (entry.endsWith(".md")) {
      results.push(fullPath);
    }
  }
  return results.sort();
};

const unquote = (value: string): string =>
  value.replace(SURROUNDING_QUOTES_PATTERN, "").trim();

const parseInlineList = (raw: string): string[] => {
  if (!(raw.startsWith("[") && raw.endsWith("]"))) {
    return [];
  }
  return raw
    .slice(1, -1)
    .split(",")
    .map((item) => unquote(item.trim()))
    .filter(Boolean);
};

type FrontmatterKey = "summary" | "read_when" | null;

const applyFrontmatterLine = (
  rawLine: string,
  state: { activeKey: FrontmatterKey; readWhen: string[]; summary: string }
): void => {
  const trimmed = rawLine.trim();
  if (!trimmed) {
    return;
  }

  if (rawLine.startsWith("summary:")) {
    state.activeKey = "summary";
    const value = rawLine.slice("summary:".length).trim();
    if (value && value !== ">" && value !== "|") {
      state.summary = unquote(value);
    }
    return;
  }

  if (rawLine.startsWith("read_when:")) {
    state.activeKey = "read_when";
    state.readWhen.push(
      ...parseInlineList(rawLine.slice("read_when:".length).trim())
    );
    return;
  }

  if (FRONTMATTER_KEY_PATTERN.test(rawLine)) {
    state.activeKey = null;
    return;
  }

  if (state.activeKey === "summary" && INDENTED_LINE_PATTERN.test(rawLine)) {
    state.summary = state.summary ? `${state.summary} ${trimmed}` : trimmed;
  } else if (
    state.activeKey === "read_when" &&
    LIST_ITEM_PATTERN.test(rawLine)
  ) {
    const item = unquote(rawLine.replace(LIST_ITEM_PATTERN, ""));
    if (item) {
      state.readWhen.push(item);
    }
  }
};

export const parseFrontmatter = (content: string): Frontmatter | null => {
  const match = content.match(FRONTMATTER_PATTERN);
  if (!match) {
    return null;
  }

  const state: {
    activeKey: FrontmatterKey;
    readWhen: string[];
    summary: string;
  } = { activeKey: null, readWhen: [], summary: "" };

  for (const rawLine of match[1].split(LINE_SPLIT_PATTERN)) {
    applyFrontmatterLine(rawLine, state);
  }

  return { readWhen: state.readWhen, summary: state.summary };
};
