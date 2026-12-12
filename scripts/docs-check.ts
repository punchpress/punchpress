import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROOT_DIR = resolve(import.meta.dir, "..");
const DOCS_DIR = join(ROOT_DIR, "docs");
const ROOT_MARKDOWN_FILES = ["README.md", "ARCHITECTURE.md", "AGENTS.md"].map(
  (name) => join(ROOT_DIR, name)
);

const EXTERNAL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const MARKDOWN_LINK_PATTERN = /!?\[[^\]]*\]\(([^)]+)\)/g;
const FORBIDDEN_LINK_TARGET_PATTERN = /(?:^|\/)plans\/|\.punch(?:$|[#?])/i;
const LINE_SPLIT_PATTERN = /\r?\n/;
const FRONTMATTER_KEY_PATTERN = /^[a-zA-Z0-9_-]+:/;
const INDENTED_LINE_PATTERN = /^\s+/;
const LIST_ITEM_PATTERN = /^\s*-\s+/;
const SURROUNDING_QUOTES_PATTERN = /^["']|["']$/g;
const INLINE_CODE_PATTERN = /`[^`]*`/g;
const WHITESPACE_PATTERN = /\s/;
const CODE_FENCE_PATTERN = /^\s*```/;

interface CheckIssue {
  file: string;
  line: number;
  message: string;
}

interface Frontmatter {
  readWhen: string[];
  summary: string;
}

const collectMarkdownFiles = (dir: string): string[] => {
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

const parseFrontmatter = (content: string): Frontmatter | null => {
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

const stripInlineCode = (line: string): string =>
  line.replace(INLINE_CODE_PATTERN, (match) => " ".repeat(match.length));

const extractTargetPath = (rawTarget: string): string => {
  const trimmed = rawTarget.trim();
  if (trimmed.startsWith("<") && trimmed.includes(">")) {
    return trimmed.slice(1, trimmed.indexOf(">")).trim();
  }
  const spaceIndex = trimmed.search(WHITESPACE_PATTERN);
  return spaceIndex === -1 ? trimmed : trimmed.slice(0, spaceIndex);
};

const validateLinkTarget = (
  filePath: string,
  lineNumber: number,
  rawTarget: string
): CheckIssue | null => {
  const target = extractTargetPath(rawTarget);
  if (
    !target ||
    target.startsWith("#") ||
    EXTERNAL_SCHEME_PATTERN.test(target)
  ) {
    return null;
  }

  if (FORBIDDEN_LINK_TARGET_PATTERN.test(target)) {
    return {
      file: filePath,
      line: lineNumber,
      message: `forbidden legacy link target "${target}"`,
    };
  }

  const [withoutHash] = target.split("#");
  const [pathOnly] = withoutHash.split("?");
  if (!pathOnly) {
    return null;
  }

  const resolved = resolve(dirname(filePath), decodeURIComponent(pathOnly));
  if (existsSync(resolved)) {
    return null;
  }

  return {
    file: filePath,
    line: lineNumber,
    message: `broken relative link "${target}"`,
  };
};

const checkLinks = (filePath: string, content: string): CheckIssue[] => {
  const issues: CheckIssue[] = [];
  const lines = content.split(LINE_SPLIT_PATTERN);
  let inFence = false;

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index];
    if (CODE_FENCE_PATTERN.test(rawLine)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }

    for (const match of stripInlineCode(rawLine).matchAll(
      MARKDOWN_LINK_PATTERN
    )) {
      const issue = validateLinkTarget(filePath, index + 1, match[1]);
      if (issue) {
        issues.push(issue);
      }
    }
  }

  return issues;
};

const checkFrontmatter = (filePath: string, content: string): CheckIssue[] => {
  const frontmatter = parseFrontmatter(content);
  if (!frontmatter) {
    return [{ file: filePath, line: 1, message: "missing YAML frontmatter" }];
  }

  const issues: CheckIssue[] = [];
  if (!frontmatter.summary) {
    issues.push({
      file: filePath,
      line: 1,
      message: "frontmatter missing non-empty summary",
    });
  }
  if (frontmatter.readWhen.length === 0) {
    issues.push({
      file: filePath,
      line: 1,
      message: "frontmatter missing non-empty read_when list",
    });
  }
  return issues;
};

const main = (): void => {
  const docFiles = collectMarkdownFiles(DOCS_DIR);
  const issues: CheckIssue[] = [];

  for (const filePath of docFiles) {
    const content = readFileSync(filePath, "utf8");
    issues.push(...checkFrontmatter(filePath, content));
    issues.push(...checkLinks(filePath, content));
  }

  for (const filePath of ROOT_MARKDOWN_FILES) {
    if (existsSync(filePath)) {
      issues.push(...checkLinks(filePath, readFileSync(filePath, "utf8")));
    } else {
      issues.push({
        file: filePath,
        line: 1,
        message: "required root Markdown file is missing",
      });
    }
  }

  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(
        `${relative(ROOT_DIR, issue.file)}:${issue.line}: ${issue.message}`
      );
    }
    console.error(
      `\ndocs:check failed with ${issues.length} issue(s) across ${docFiles.length + ROOT_MARKDOWN_FILES.length} files.`
    );
    process.exit(1);
  }

  console.log(
    `docs:check passed (${docFiles.length} docs files + ${ROOT_MARKDOWN_FILES.length} root files, 0 issues).`
  );
};

main();
