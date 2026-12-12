const NOISE_TOKENS = new Set([
  "action",
  "actions",
  "app",
  "apps",
  "base",
  "canvas",
  "cli",
  "common",
  "component",
  "components",
  "constant",
  "constants",
  "contract",
  "controller",
  "core",
  "default",
  "desktop",
  "editor",
  "electron",
  "engine",
  "file",
  "files",
  "helper",
  "helpers",
  "hook",
  "hooks",
  "index",
  "internal",
  "manager",
  "managers",
  "mode",
  "model",
  "node",
  "nodes",
  "overlay",
  "package",
  "packages",
  "panel",
  "panels",
  "paper",
  "primitive",
  "primitives",
  "query",
  "queries",
  "render",
  "schema",
  "script",
  "scripts",
  "session",
  "shared",
  "spec",
  "src",
  "state",
  "store",
  "test",
  "tests",
  "tool",
  "tools",
  "type",
  "types",
  "ui",
  "unit",
  "use",
  "util",
  "utils",
  "view",
  "web",
]);

const UNSINGULARIZED_TOKENS = new Set([
  "alias",
  "axis",
  "canvas",
  "focus",
  "lens",
  "radius",
  "status",
]);

const MAX_SINGLE_TOKEN_FANOUT = 20;
const LEADING_WORKSPACE_PREFIX =
  /^(?:packages\/[^/]+\/src\/|apps\/web\/src\/|apps\/desktop\/src-electron\/|apps\/sync-server\/src\/|oxlint-plugin-punchpress\/|scripts\/)/;
export const FILE_EXTENSION_PATTERN = /(?:\.(?:test|spec))?\.[tj]sx?$/;
const TOKEN_SPLIT_PATTERN = /[-_.\s]+/;

const singularizeToken = (token: string): string => {
  if (token.length <= 3 || UNSINGULARIZED_TOKENS.has(token)) {
    return token;
  }
  if (token.endsWith("ies") && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.endsWith("ches") || token.endsWith("shes")) {
    return token.slice(0, -2);
  }
  if (token.endsWith("s") && !token.endsWith("ss") && !token.endsWith("us")) {
    return token.slice(0, -1);
  }
  return token;
};

const tokenizeSegment = (segment: string): string[] =>
  segment
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .split(TOKEN_SPLIT_PATTERN)
    .filter((token) => token.length >= 2 && !NOISE_TOKENS.has(token))
    .map(singularizeToken)
    .filter((token) => token.length >= 2 && !NOISE_TOKENS.has(token));

export const extractTokenGroups = (filePath: string): string[][] => {
  const trimmed = filePath
    .replace(LEADING_WORKSPACE_PREFIX, "")
    .replace(FILE_EXTENSION_PATTERN, "");
  const groups: string[][] = [];
  const seen = new Set<string>();

  for (const segment of trimmed.split("/")) {
    const tokens = [...new Set(tokenizeSegment(segment))];
    if (tokens.length === 0) {
      continue;
    }
    const key = tokens.join("+");
    if (!seen.has(key)) {
      seen.add(key);
      groups.push(tokens);
    }
  }
  return groups;
};

const getTestPathTokenSet = (testPath: string): Set<string> => {
  const withoutExt = testPath.replace(FILE_EXTENSION_PATTERN, "");
  const tokens = new Set<string>();
  for (const segment of withoutExt.split("/")) {
    for (const token of tokenizeSegment(segment)) {
      tokens.add(token);
    }
  }
  return tokens;
};

export const matchTestsByTokenGroups = (
  inputPath: string,
  candidateTests: string[]
): string[] => {
  const groups = extractTokenGroups(inputPath);
  if (groups.length === 0) {
    return [];
  }

  const testTokens = new Map<string, Set<string>>();
  for (const testPath of candidateTests) {
    testTokens.set(testPath, getTestPathTokenSet(testPath));
  }

  const matched = new Set<string>();
  const deferredBroad: Array<{ matches: string[]; size: number }> = [];

  for (const group of groups) {
    const groupMatches = candidateTests.filter((testPath) => {
      const tokens = testTokens.get(testPath);
      return tokens !== undefined && group.every((token) => tokens.has(token));
    });
    if (groupMatches.length === 0) {
      continue;
    }
    if (group.length >= 2 || groupMatches.length <= MAX_SINGLE_TOKEN_FANOUT) {
      for (const match of groupMatches) {
        matched.add(match);
      }
    } else {
      deferredBroad.push({ matches: groupMatches, size: groupMatches.length });
    }
  }

  if (matched.size === 0 && deferredBroad.length > 0) {
    deferredBroad.sort((a, b) => a.size - b.size);
    for (const match of deferredBroad[0].matches.slice(
      0,
      MAX_SINGLE_TOKEN_FANOUT
    )) {
      matched.add(match);
    }
  }

  return [...matched];
};
