import { existsSync, readFileSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { Glob } from "bun";
import type { ImportReference, ModuleGraph, ScannedFile } from "./types.ts";

const SCAN_PATTERNS = [
  "packages/*/src/**/*.{ts,tsx}",
  "packages/**/*.test.{ts,tsx}",
  "apps/web/src/**/*.{ts,tsx}",
  "apps/web/tests/*.{ts,tsx}",
  "apps/web/tests/editor-contract/**/*.{ts,tsx}",
  "apps/web/tests/performance/unit/**/*.{ts,tsx}",
  "apps/desktop/src-electron/**/*.{ts,tsx}",
  "apps/sync-server/src/**/*.{ts,tsx}",
  "oxlint-plugin-punchpress/**/*.{ts,tsx}",
  "scripts/**/*.{ts,tsx}",
];

const EXCLUDED_PATTERNS = [
  "**/node_modules/**",
  "**/dist/**",
  "**/*.d.ts",
  "apps/web/tests/e2e/**",
  "apps/web/tests/e2e-embed/**",
];

const PACKAGE_EXPORT_MAP: Record<string, string> = {
  "@punchpress/agent": "packages/agent/src/index.ts",
  "@punchpress/engine": "packages/engine/src/index.ts",
  "@punchpress/engine/vector-path":
    "packages/engine/src/tools/vector-path/index.ts",
  "@punchpress/punch-schema": "packages/punch-schema/src/index.ts",
  "@punchpress/react": "packages/react/src/index.ts",
  "@punchpress/render": "packages/render/src/index.ts",
  "@punchpress/render/png-metadata": "packages/render/src/png-metadata.ts",
  "@punchpress/render/rasterize-svg": "packages/render/src/rasterize-svg.ts",
  "@punchpress/store": "packages/store/src/index.ts",
  "@punchpress/sync-core": "packages/sync-core/src/index.ts",
};

const JS_EXTENSION_PATTERN = /\.(?:m?js|cjs|jsx)$/;
const TEST_FILE_PATTERN = /\.test\.[tj]sx?$/;
const STATIC_IMPORT_PATTERN =
  /\bimport\s+(?:type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']/g;
const SIDE_EFFECT_IMPORT_PATTERN = /^\s*import\s+["']([^"']+)["']/gm;
const DYNAMIC_IMPORT_PATTERN = /\bimport\s*\(\s*["'`]([^"'`$?]+)/g;
const RE_EXPORT_PATTERN =
  /\bexport\s+(?:type\s+)?(\*|\{[\s\S]*?\})\s+from\s+["']([^"']+)["']/g;
const LOCAL_EXPORT_PATTERN =
  /\bexport\s+(?:declare\s+)?(?:async\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g;
const NAMED_EXPORT_BLOCK_PATTERN =
  /\bexport\s+(?:type\s+)?\{([^}]+)\}(?!\s*from)/g;
const BRACE_BLOCK_PATTERN = /\{([\s\S]*?)\}/;
const DEFAULT_IMPORT_PATTERN = /^([A-Za-z_$][\w$]*)/;
const TYPE_PREFIX_PATTERN = /^type\s+/;
const ALIAS_SPLIT_PATTERN = /\s+as\s+/;

export const toPosixPath = (filePath: string): string =>
  filePath.split("\\").join("/");

export const isUnitTestFile = (filePath: string): boolean =>
  TEST_FILE_PATTERN.test(filePath);

const parseNamedSpecifiers = (clause: string): string[] => {
  const symbols: string[] = [];
  const braceMatch = clause.match(BRACE_BLOCK_PATTERN);
  if (braceMatch) {
    for (const rawPart of braceMatch[1].split(",")) {
      const cleaned = rawPart.trim().replace(TYPE_PREFIX_PATTERN, "").trim();
      if (!cleaned) {
        continue;
      }
      const [original, alias] = cleaned.split(ALIAS_SPLIT_PATTERN);
      if (original) {
        symbols.push(original.trim());
      }
      if (alias && alias.trim() !== original?.trim()) {
        symbols.push(alias.trim());
      }
    }
  }
  const defaultMatch = clause.trim().match(DEFAULT_IMPORT_PATTERN);
  if (defaultMatch && defaultMatch[1] !== "type") {
    symbols.push(defaultMatch[1]);
  }
  return [...new Set(symbols)];
};

const parseLocalExports = (source: string): string[] => {
  const names = new Set<string>();
  for (const match of source.matchAll(LOCAL_EXPORT_PATTERN)) {
    names.add(match[1]);
  }
  for (const match of source.matchAll(NAMED_EXPORT_BLOCK_PATTERN)) {
    for (const rawPart of match[1].split(",")) {
      const cleaned = rawPart.trim().replace(TYPE_PREFIX_PATTERN, "").trim();
      if (!cleaned) {
        continue;
      }
      const [original, alias] = cleaned.split(ALIAS_SPLIT_PATTERN);
      names.add((alias ?? original).trim());
    }
  }
  return [...names];
};

const tryResolveFile = (
  candidateBase: string,
  knownFiles: Set<string>,
  rootDir: string
): string | null => {
  const normalized = posix.normalize(candidateBase).replace(/^\.\//, "");
  const stripped = normalized.replace(JS_EXTENSION_PATTERN, "");
  const candidates = [
    normalized,
    `${stripped}.ts`,
    `${stripped}.tsx`,
    `${stripped}.mts`,
    `${stripped}.js`,
    `${stripped}.jsx`,
    `${stripped}/index.ts`,
    `${stripped}/index.tsx`,
    `${stripped}/index.js`,
  ];

  for (const candidate of candidates) {
    if (knownFiles.has(candidate)) {
      return candidate;
    }
  }
  for (const candidate of candidates) {
    if (existsSync(resolve(rootDir, candidate))) {
      return candidate;
    }
  }
  return null;
};

export const resolveModuleSpecifier = (
  fromFile: string,
  specifier: string,
  knownFiles: Set<string>,
  rootDir: string
): string | null => {
  if (specifier in PACKAGE_EXPORT_MAP) {
    return PACKAGE_EXPORT_MAP[specifier];
  }
  if (specifier.startsWith("@/")) {
    return tryResolveFile(
      `apps/web/src/${specifier.slice(2)}`,
      knownFiles,
      rootDir
    );
  }
  if (specifier.startsWith(".")) {
    const baseDir = dirname(fromFile);
    const joined = baseDir === "." ? specifier : `${baseDir}/${specifier}`;
    return tryResolveFile(joined, knownFiles, rootDir);
  }
  return null;
};

export const parseFileImportsAndExports = (
  filePath: string,
  source: string,
  knownFiles: Set<string>,
  rootDir: string
): ScannedFile => {
  const imports: ImportReference[] = [];
  const reExports: ImportReference[] = [];
  const seenSpecifiers = new Set<string>();

  for (const match of source.matchAll(STATIC_IMPORT_PATTERN)) {
    const clause = match[1];
    const specifier = match[2];
    seenSpecifiers.add(specifier);
    imports.push({
      isStar: clause.includes("*"),
      specifier,
      symbols: parseNamedSpecifiers(clause),
      target: resolveModuleSpecifier(filePath, specifier, knownFiles, rootDir),
    });
  }

  for (const match of source.matchAll(SIDE_EFFECT_IMPORT_PATTERN)) {
    const specifier = match[1];
    if (seenSpecifiers.has(specifier)) {
      continue;
    }
    imports.push({
      isStar: false,
      specifier,
      symbols: [],
      target: resolveModuleSpecifier(filePath, specifier, knownFiles, rootDir),
    });
  }

  for (const match of source.matchAll(DYNAMIC_IMPORT_PATTERN)) {
    const specifier = match[1];
    imports.push({
      isStar: false,
      specifier,
      symbols: [],
      target: resolveModuleSpecifier(filePath, specifier, knownFiles, rootDir),
    });
  }

  for (const match of source.matchAll(RE_EXPORT_PATTERN)) {
    const clause = match[1];
    const specifier = match[2];
    const ref: ImportReference = {
      isStar: clause.trim() === "*",
      specifier,
      symbols: clause.trim() === "*" ? [] : parseNamedSpecifiers(clause),
      target: resolveModuleSpecifier(filePath, specifier, knownFiles, rootDir),
    };
    reExports.push(ref);
    imports.push(ref);
  }

  return {
    exports: parseLocalExports(source),
    imports,
    isTest: isUnitTestFile(filePath),
    path: filePath,
    reExports,
  };
};

export const buildModuleGraph = (rootDir: string): ModuleGraph => {
  const excludedGlobs = EXCLUDED_PATTERNS.map((pattern) => new Glob(pattern));
  const discovered = new Set<string>();

  for (const pattern of SCAN_PATTERNS) {
    for (const entry of new Glob(pattern).scanSync({
      cwd: rootDir,
      onlyFiles: true,
    })) {
      const normalized = toPosixPath(entry);
      if (excludedGlobs.some((glob) => glob.match(normalized))) {
        continue;
      }
      discovered.add(normalized);
    }
  }

  const files = new Map<string, ScannedFile>();
  const importers = new Map<
    string,
    Array<{ isStar: boolean; source: string; symbols: string[] }>
  >();
  const testFiles: string[] = [];

  for (const filePath of [...discovered].sort()) {
    const source = readFileSync(resolve(rootDir, filePath), "utf8");
    const scanned = parseFileImportsAndExports(
      filePath,
      source,
      discovered,
      rootDir
    );
    files.set(filePath, scanned);
    if (scanned.isTest) {
      testFiles.push(filePath);
    }
    for (const ref of scanned.imports) {
      if (!ref.target) {
        continue;
      }
      const list = importers.get(ref.target) ?? [];
      list.push({
        isStar: ref.isStar,
        source: filePath,
        symbols: ref.symbols,
      });
      importers.set(ref.target, list);
    }
  }

  return { files, importers, rootDir, testFiles };
};
