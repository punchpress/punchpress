import { dirname } from "node:path";
import { isUnitTestFile } from "./graph.ts";
import type { ModuleGraph } from "./types.ts";

export const ENGINE_DOMAIN_BARRELS = new Set([
  "packages/engine/src/appearance/index.ts",
  "packages/engine/src/collaboration/index.ts",
  "packages/engine/src/document/index.ts",
  "packages/engine/src/history/index.ts",
  "packages/engine/src/nodes/index.ts",
  "packages/engine/src/raster/index.ts",
  "packages/engine/src/selection/index.ts",
  "packages/engine/src/tools/index.ts",
  "packages/engine/src/viewport/index.ts",
]);

export const PACKAGE_BARRELS = new Set([
  "packages/agent/src/index.ts",
  "packages/engine/src/index.ts",
  "packages/punch-schema/src/index.ts",
  "packages/react/src/index.ts",
  "packages/render/src/index.ts",
  "packages/store/src/index.ts",
  "packages/sync-core/src/index.ts",
]);

export const HUB_STOP_FILES = new Set([
  "packages/engine/src/editor.ts",
  "packages/punch-schema/src/create-punch-schema.ts",
  "packages/punch-schema/src/schema.ts",
  "packages/store/src/store.ts",
]);

export const CORE_INFRASTRUCTURE_FILES = new Set([
  ...PACKAGE_BARRELS,
  ...HUB_STOP_FILES,
]);

export const UBIQUITOUS_SYMBOLS = new Set([
  "Bounds",
  "Document",
  "Editor",
  "Node",
  "Point",
  "ROOT_PARENT_ID",
  "Rect",
  "Store",
  "createEditor",
  "createStore",
  "default",
]);

export const getCoreSuiteForFile = (
  filePath: string,
  graph: ModuleGraph
): string[] => {
  if (filePath.startsWith("packages/render/")) {
    return graph.testFiles.filter((t) => t.startsWith("packages/render/"));
  }
  if (filePath.startsWith("packages/sync-core/")) {
    return graph.testFiles.filter((t) =>
      t.startsWith("apps/web/tests/editor-contract/sync/")
    );
  }
  if (filePath.startsWith("packages/agent/")) {
    return graph.testFiles.filter((t) =>
      t.startsWith("apps/web/tests/editor-contract/agent/")
    );
  }
  const editorContract = graph.testFiles.filter((t) =>
    t.startsWith("apps/web/tests/editor-contract/")
  );
  if (filePath.startsWith("packages/punch-schema/")) {
    const renderTests = graph.testFiles.filter((t) =>
      t.startsWith("packages/render/")
    );
    return [...editorContract, ...renderTests];
  }
  return editorContract;
};

export const collectNonBarrelClosure = (
  startFile: string,
  graph: ModuleGraph
): {
  directTests: Set<string>;
  hitBarrels: Set<string>;
  hitHub: boolean;
} => {
  const directTests = new Set<string>();
  const hitBarrels = new Set<string>();
  const visitedSources = new Set<string>([startFile]);
  const queue = [startFile];
  let hitHub = false;

  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const edge of graph.importers.get(current) ?? []) {
      if (isUnitTestFile(edge.source)) {
        directTests.add(edge.source);
        continue;
      }
      if (PACKAGE_BARRELS.has(edge.source)) {
        hitBarrels.add(edge.source);
        continue;
      }
      if (ENGINE_DOMAIN_BARRELS.has(edge.source)) {
        hitBarrels.add("packages/engine/src/index.ts");
        continue;
      }
      if (HUB_STOP_FILES.has(edge.source)) {
        hitHub = true;
        continue;
      }
      if (!visitedSources.has(edge.source)) {
        visitedSources.add(edge.source);
        queue.push(edge.source);
      }
    }
  }

  return { directTests, hitBarrels, hitHub };
};

export const collectDirectExportedSymbols = (
  inputPath: string,
  hitBarrels: Set<string>,
  graph: ModuleGraph
): Set<string> => {
  const symbols = new Set<string>();
  const scanned = graph.files.get(inputPath);
  if (scanned) {
    for (const name of scanned.exports) {
      if (!UBIQUITOUS_SYMBOLS.has(name) && name.length >= 3) {
        symbols.add(name);
      }
    }
  }
  for (const barrel of hitBarrels) {
    const barrelFile = graph.files.get(barrel);
    if (!barrelFile) {
      continue;
    }
    for (const ref of barrelFile.reExports) {
      if (ref.target !== inputPath) {
        continue;
      }
      for (const name of ref.symbols) {
        if (!UBIQUITOUS_SYMBOLS.has(name) && name.length >= 3) {
          symbols.add(name);
        }
      }
    }
  }
  return symbols;
};

export const findTestsImportingSymbols = (
  symbols: Set<string>,
  candidateTests: string[],
  graph: ModuleGraph
): string[] => {
  if (symbols.size === 0) {
    return [];
  }
  const matches: string[] = [];
  for (const testPath of candidateTests) {
    const scanned = graph.files.get(testPath);
    if (!scanned) {
      continue;
    }
    if (
      scanned.imports.some((ref) =>
        ref.symbols.some((symbol) => symbols.has(symbol))
      )
    ) {
      matches.push(testPath);
    }
  }
  return matches;
};

export const findBarrelConsumers = (
  barrels: Set<string>,
  graph: ModuleGraph
): string[] => {
  const consumers = new Set<string>();
  for (const barrel of barrels) {
    for (const edge of graph.importers.get(barrel) ?? []) {
      if (isUnitTestFile(edge.source)) {
        consumers.add(edge.source);
      }
    }
  }
  return [...consumers];
};

export const findSiblingDirectTests = (
  inputPath: string,
  graph: ModuleGraph
): string[] => {
  const scanned = graph.files.get(inputPath);
  if (!scanned) {
    return [];
  }
  const folder = dirname(inputPath);
  const matches = new Set<string>();

  for (const ref of scanned.imports) {
    if (!ref.target || dirname(ref.target) !== folder) {
      continue;
    }
    for (const edge of graph.importers.get(ref.target) ?? []) {
      if (isUnitTestFile(edge.source)) {
        matches.add(edge.source);
      }
    }
  }
  return [...matches];
};
