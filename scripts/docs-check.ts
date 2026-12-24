import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import {
  collectMarkdownFiles,
  DOCS_DIR,
  parseFrontmatter,
  ROOT_DIR,
} from "./docs-pages";

const ROOT_MARKDOWN_FILES = ["README.md", "ARCHITECTURE.md", "AGENTS.md"].map(
  (name) => join(ROOT_DIR, name)
);

const EXTERNAL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const MARKDOWN_LINK_PATTERN = /!?\[[^\]]*\]\(([^)]+)\)/g;
const FORBIDDEN_LINK_TARGET_PATTERN = /(?:^|\/)plans\/|\.punch(?:$|[#?])/i;
const LINE_SPLIT_PATTERN = /\r?\n/;
const INLINE_CODE_PATTERN = /`[^`]*`/g;
const WHITESPACE_PATTERN = /\s/;
const CODE_FENCE_PATTERN = /^\s*```/;

interface CheckIssue {
  file: string;
  line: number;
  message: string;
}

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
