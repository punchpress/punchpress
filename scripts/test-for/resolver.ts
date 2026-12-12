import { posix } from "node:path";
import {
  CORE_INFRASTRUCTURE_FILES,
  collectDirectExportedSymbols,
  collectNonBarrelClosure,
  findBarrelConsumers,
  findSiblingDirectTests,
  findTestsImportingSymbols,
  getCoreSuiteForFile,
  PACKAGE_BARRELS,
  UBIQUITOUS_SYMBOLS,
} from "./barrel-match.ts";
import {
  findMatchingE2ESpecs,
  formatE2ECommand,
  mapPathsToE2ETags,
  scanE2ESpecTags,
} from "./e2e-tags.ts";
import { buildModuleGraph, isUnitTestFile, toPosixPath } from "./graph.ts";
import { FILE_EXTENSION_PATTERN, matchTestsByTokenGroups } from "./tokens.ts";
import type { ModuleGraph, TestTargetResult } from "./types.ts";

const getScopedFallbackCandidates = (
  inputPath: string,
  graph: ModuleGraph
): string[] => {
  if (inputPath.startsWith("apps/desktop/")) {
    return graph.testFiles.filter((t) => t.startsWith("apps/desktop/"));
  }
  if (inputPath.startsWith("oxlint-plugin-punchpress/")) {
    return graph.testFiles.filter((t) =>
      t.startsWith("oxlint-plugin-punchpress/")
    );
  }
  if (inputPath.startsWith("scripts/")) {
    return graph.testFiles.filter((t) => t.startsWith("scripts/"));
  }
  return graph.testFiles.filter((t) => t.startsWith("apps/web/tests/"));
};

const collectImportedBarrelSymbols = (
  inputPath: string,
  graph: ModuleGraph
): Set<string> => {
  const symbols = new Set<string>();
  const scanned = graph.files.get(inputPath);
  if (!scanned) {
    return symbols;
  }
  for (const ref of scanned.imports) {
    if (!ref.target || !PACKAGE_BARRELS.has(ref.target)) {
      continue;
    }
    for (const sym of ref.symbols) {
      if (!UBIQUITOUS_SYMBOLS.has(sym) && sym.length >= 3) {
        symbols.add(sym);
      }
    }
  }
  return symbols;
};

const resolveUnitTestsForInput = (
  inputPath: string,
  graph: ModuleGraph
): string[] => {
  if (isUnitTestFile(inputPath) && graph.files.has(inputPath)) {
    return [inputPath];
  }
  if (CORE_INFRASTRUCTURE_FILES.has(inputPath)) {
    return getCoreSuiteForFile(inputPath, graph);
  }

  const matched = new Set<string>();
  const colocatedStem = inputPath.replace(FILE_EXTENSION_PATTERN, "");
  for (const ext of [".test.ts", ".test.tsx"]) {
    const colocated = `${colocatedStem}${ext}`;
    if (graph.files.has(colocated)) {
      matched.add(colocated);
    }
  }

  const { directTests, hitBarrels, hitHub } = collectNonBarrelClosure(
    inputPath,
    graph
  );
  for (const testPath of directTests) {
    matched.add(testPath);
  }

  if (hitHub) {
    const pkgMatch = inputPath.match(/^packages\/([^/]+)\//);
    if (pkgMatch) {
      hitBarrels.add(`packages/${pkgMatch[1]}/src/index.ts`);
    }
  }

  if (hitBarrels.size > 0) {
    const barrelTests = findBarrelConsumers(hitBarrels, graph);
    const symbols = collectDirectExportedSymbols(inputPath, hitBarrels, graph);
    for (const testPath of findTestsImportingSymbols(
      symbols,
      barrelTests,
      graph
    )) {
      matched.add(testPath);
    }
    for (const testPath of matchTestsByTokenGroups(inputPath, barrelTests)) {
      matched.add(testPath);
    }
  }

  if (matched.size === 0) {
    for (const testPath of findSiblingDirectTests(inputPath, graph)) {
      matched.add(testPath);
    }
    const importedBarrelSymbols = collectImportedBarrelSymbols(
      inputPath,
      graph
    );
    for (const testPath of findTestsImportingSymbols(
      importedBarrelSymbols,
      graph.testFiles,
      graph
    )) {
      matched.add(testPath);
    }
    const scopedCandidates = getScopedFallbackCandidates(inputPath, graph);
    for (const testPath of matchTestsByTokenGroups(
      inputPath,
      scopedCandidates
    )) {
      matched.add(testPath);
    }
  }

  return [...matched].sort();
};

export const normalizeInputPath = (
  rawPath: string,
  rootDir: string
): string => {
  const posixRoot = toPosixPath(rootDir).replace(/\/$/, "");
  let cleaned = toPosixPath(rawPath).trim();
  if (cleaned.startsWith(`${posixRoot}/`)) {
    cleaned = cleaned.slice(posixRoot.length + 1);
  }
  return posix.normalize(cleaned).replace(/^\.\//, "");
};

export const resolveTestTargets = (
  rawInputs: string[],
  rootDir: string
): TestTargetResult => {
  const inputs = [
    ...new Set(
      rawInputs
        .map((input) => normalizeInputPath(input, rootDir))
        .filter(Boolean)
    ),
  ].sort();

  const graph = buildModuleGraph(rootDir);
  const specTags = scanE2ESpecTags(rootDir);
  const unitSet = new Set<string>();

  for (const inputPath of inputs) {
    for (const testPath of resolveUnitTestsForInput(inputPath, graph)) {
      unitSet.add(testPath);
    }
  }

  const unitTests = [...unitSet].sort();
  const e2eTags = mapPathsToE2ETags(inputs, specTags);
  const e2eSpecs = findMatchingE2ESpecs(e2eTags, specTags);

  return {
    commands: {
      e2e: formatE2ECommand(e2eTags),
      unit: unitTests.length > 0 ? `bun test ${unitTests.join(" ")}` : null,
    },
    e2eSpecs,
    e2eTags,
    inputs,
    unitTests,
  };
};
