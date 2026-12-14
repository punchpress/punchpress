import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import ts from "typescript";

export const ENGINE_DOMAINS = [
  "appearance",
  "collaboration",
  "document",
  "history",
  "nodes",
  "raster",
  "selection",
  "tools",
  "viewport",
] as const;

const ENGINE_DOMAIN_SET: ReadonlySet<string> = new Set(ENGINE_DOMAINS);

export interface RuntimeDomainEdgeSource {
  readonly fromFile: string;
  readonly specifier: string;
  readonly toFile: string;
}

export interface EngineDomainGraphResult {
  readonly cycles: readonly (readonly string[])[];
  readonly edges: ReadonlyMap<
    string,
    ReadonlyMap<string, readonly RuntimeDomainEdgeSource[]>
  >;
  readonly topologicalOrder: readonly string[] | null;
}

const collectTypeScriptFiles = (directory: string): string[] => {
  const results: string[] = [];
  for (const entry of readdirSync(directory).sort()) {
    const fullPath = join(directory, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectTypeScriptFiles(fullPath));
    } else if (/\.tsx?$/u.test(entry) && !entry.endsWith(".d.ts")) {
      results.push(fullPath);
    }
  }
  return results;
};

const getGraphNode = (engineRelativePath: string): string | null => {
  const slashIndex = engineRelativePath.indexOf("/");
  if (slashIndex === -1) return engineRelativePath.replace(/\.tsx?$/u, "");
  const domain = engineRelativePath.slice(0, slashIndex);
  return ENGINE_DOMAIN_SET.has(domain) ? domain : null;
};

const isRuntimeImport = (statement: ts.ImportDeclaration): boolean => {
  const clause = statement.importClause;
  if (!clause || clause.name) return true;
  if (clause.isTypeOnly || !clause.namedBindings) return false;
  if (ts.isNamespaceImport(clause.namedBindings)) return true;
  return clause.namedBindings.elements.some((element) => !element.isTypeOnly);
};

const isRuntimeExport = (statement: ts.ExportDeclaration): boolean => {
  if (statement.isTypeOnly) return false;
  const clause = statement.exportClause;
  if (!clause || ts.isNamespaceExport(clause)) return true;
  return clause.elements.some((element) => !element.isTypeOnly);
};

const collectRuntimeRelativeSpecifiers = (
  sourceFile: ts.SourceFile
): string[] => {
  const specifiers: string[] = [];

  for (const stmt of sourceFile.statements) {
    if (
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      isRuntimeImport(stmt) &&
      stmt.moduleSpecifier.text.startsWith(".")
    ) {
      specifiers.push(stmt.moduleSpecifier.text);
    } else if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      isRuntimeExport(stmt) &&
      stmt.moduleSpecifier.text.startsWith(".")
    ) {
      specifiers.push(stmt.moduleSpecifier.text);
    }
  }

  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text.startsWith(".")
    ) {
      specifiers.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return specifiers;
};

const resolveRelativeTarget = (
  engineSrcRoot: string,
  fromRelativePath: string,
  specifier: string
): string | null => {
  const normalized = posix.normalize(
    posix.join(posix.dirname(fromRelativePath), specifier)
  );
  if (normalized.startsWith("..")) return null;

  for (const candidate of [
    normalized,
    `${normalized}.ts`,
    `${normalized}.tsx`,
    posix.join(normalized, "index.ts"),
    posix.join(normalized, "index.tsx"),
  ]) {
    const abs = join(engineSrcRoot, candidate);
    if (existsSync(abs) && statSync(abs).isFile()) return candidate;
  }
  return normalized;
};

export const findGraphCycles = (
  nodes: readonly string[],
  adjacency: ReadonlyMap<string, ReadonlySet<string>>
): string[][] => {
  const sorted = [...nodes].sort();
  const state = new Map<string, number>(sorted.map((n) => [n, 0]));
  const stack: string[] = [];
  const seen = new Set<string>();
  const cycles: string[][] = [];

  const recordCycle = (cycleNodes: string[]) => {
    const start = cycleNodes.indexOf([...cycleNodes].sort()[0]);
    const canonical = [
      ...cycleNodes.slice(start),
      ...cycleNodes.slice(0, start),
    ];
    const key = canonical.join("->");
    if (!seen.has(key)) {
      seen.add(key);
      cycles.push([...canonical, canonical[0]]);
    }
  };

  const visit = (node: string) => {
    state.set(node, 1);
    stack.push(node);
    for (const next of [...(adjacency.get(node) ?? [])].sort()) {
      const nextState = state.get(next);
      if (nextState === 1) {
        const idx = stack.indexOf(next);
        if (idx !== -1) recordCycle(stack.slice(idx));
      } else if (nextState === 0) {
        visit(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  };

  for (const node of sorted) {
    if (state.get(node) === 0) visit(node);
  }
  return cycles;
};

const computeTopologicalOrder = (
  nodes: readonly string[],
  adjacency: ReadonlyMap<string, ReadonlySet<string>>
): string[] | null => {
  const depCount = new Map(nodes.map((n) => [n, 0]));
  const dependents = new Map(nodes.map((n) => [n, new Set<string>()]));

  for (const [from, targets] of adjacency) {
    if (!depCount.has(from)) continue;
    for (const to of targets) {
      if (!depCount.has(to)) continue;
      dependents.get(to)?.add(from);
      depCount.set(from, (depCount.get(from) ?? 0) + 1);
    }
  }

  const ready = [...nodes].filter((n) => depCount.get(n) === 0).sort();
  const order: string[] = [];
  while (ready.length > 0) {
    const next = ready.shift();
    if (!next) break;
    order.push(next);
    for (const dep of [...(dependents.get(next) ?? [])].sort()) {
      const remaining = (depCount.get(dep) ?? 1) - 1;
      depCount.set(dep, remaining);
      if (remaining === 0) {
        ready.push(dep);
        ready.sort();
      }
    }
  }
  return order.length === nodes.length ? order : null;
};

export const analyzeEngineDomainGraph = (
  engineSrcRoot: string
): EngineDomainGraphResult => {
  const edges = new Map<string, Map<string, RuntimeDomainEdgeSource[]>>();
  const adjacency = new Map<string, Set<string>>();
  const graphNodes = new Set<string>(ENGINE_DOMAINS);

  for (const absFile of collectTypeScriptFiles(engineSrcRoot)) {
    const rel = absFile.slice(engineSrcRoot.length + 1).replaceAll("\\", "/");
    const fromNode = getGraphNode(rel);
    if (!fromNode) continue;

    const sf = ts.createSourceFile(
      absFile,
      readFileSync(absFile, "utf8"),
      ts.ScriptTarget.Latest,
      false,
      rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );

    for (const spec of collectRuntimeRelativeSpecifiers(sf)) {
      const targetRel = resolveRelativeTarget(engineSrcRoot, rel, spec);
      if (!targetRel) continue;
      const toNode = getGraphNode(targetRel);
      if (!toNode || toNode === fromNode) continue;

      graphNodes.add(fromNode);
      graphNodes.add(toNode);
      const targets = edges.get(fromNode) ?? new Map();
      edges.set(fromNode, targets);
      const sources = targets.get(toNode) ?? [];
      targets.set(toNode, sources);
      sources.push({ fromFile: rel, specifier: spec, toFile: targetRel });

      const neighbors = adjacency.get(fromNode) ?? new Set();
      adjacency.set(fromNode, neighbors);
      neighbors.add(toNode);
    }
  }

  const cycles = findGraphCycles([...graphNodes], adjacency);
  const domainAdjacency = new Map(
    ENGINE_DOMAINS.map((d) => [
      d,
      new Set(
        [...(adjacency.get(d) ?? [])].filter((t) => ENGINE_DOMAIN_SET.has(t))
      ),
    ])
  );

  return {
    cycles,
    edges,
    topologicalOrder:
      cycles.length === 0
        ? computeTopologicalOrder(ENGINE_DOMAINS, domainAdjacency)
        : null,
  };
};

if (import.meta.main) {
  const result = analyzeEngineDomainGraph(
    join(process.cwd(), "packages/engine/src")
  );
  if (result.cycles.length > 0) {
    process.stderr.write(
      `Engine domain runtime import graph has ${result.cycles.length} cycle(s):\n`
    );
    for (const cycle of result.cycles) {
      process.stderr.write(`\n  Cycle: ${cycle.join(" -> ")}\n`);
      for (let i = 0; i < cycle.length - 1; i += 1) {
        const sources = result.edges.get(cycle[i])?.get(cycle[i + 1]) ?? [];
        for (const s of sources.slice(0, 5)) {
          process.stderr.write(
            `    ${s.fromFile} -> ${s.toFile} ("${s.specifier}")\n`
          );
        }
      }
    }
    process.exit(1);
  }
  process.stdout.write(
    `Engine domain graph is cycle-free (${ENGINE_DOMAINS.length} domains): ${(result.topologicalOrder ?? []).join(" -> ")}\n`
  );
}
