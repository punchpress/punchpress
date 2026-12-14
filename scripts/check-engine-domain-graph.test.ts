import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  analyzeEngineDomainGraph,
  findGraphCycles,
} from "./check-engine-domain-graph.ts";

const withTempEngineSrc = (
  files: Readonly<Record<string, string>>,
  run: (engineSrcRoot: string) => void
) => {
  const root = mkdtempSync(join(tmpdir(), "punchpress-domain-graph-"));
  try {
    for (const [relativePath, content] of Object.entries(files)) {
      const fullPath = join(root, relativePath);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content);
    }
    run(root);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
};

describe("engine domain graph cycle checker", () => {
  test("detects a direct runtime cycle between two domains", () => {
    withTempEngineSrc(
      {
        "appearance/index.ts":
          'import { getNode } from "../nodes";\nexport const a = getNode;\n',
        "nodes/index.ts":
          'import { a } from "../appearance";\nexport const getNode = () => a;\n',
      },
      (engineSrcRoot) => {
        const result = analyzeEngineDomainGraph(engineSrcRoot);
        expect(result.cycles).toEqual([["appearance", "nodes", "appearance"]]);
        expect(result.topologicalOrder).toBeNull();
      }
    );
  });

  test("ignores type-only imports and inline type specifiers", () => {
    withTempEngineSrc(
      {
        "appearance/index.ts":
          'import type { NodeId } from "../nodes";\nimport { type ViewportRect } from "../viewport";\nexport type PaintRef = { id: NodeId; rect: ViewportRect };\nexport const paint = 1;\n',
        "nodes/index.ts":
          'import { paint } from "../appearance";\nexport type NodeId = string;\nexport const nodePaint = paint;\n',
        "viewport/index.ts":
          'import { nodePaint } from "../nodes";\nexport type ViewportRect = { x: number };\nexport const viewportPaint = nodePaint;\n',
      },
      (engineSrcRoot) => {
        const result = analyzeEngineDomainGraph(engineSrcRoot);
        expect(result.cycles).toEqual([]);
        expect(result.topologicalOrder).not.toBeNull();
      }
    );
  });

  test("detects cycles bridged through root engine helper files", () => {
    withTempEngineSrc(
      {
        "appearance/index.ts":
          'import { helper } from "../shared-helper";\nexport const a = helper;\n',
        "nodes/index.ts":
          'import { a } from "../appearance";\nexport const n = a;\n',
        "shared-helper.ts":
          'import { n } from "./nodes";\nexport const helper = n;\n',
      },
      (engineSrcRoot) => {
        const result = analyzeEngineDomainGraph(engineSrcRoot);
        expect(result.cycles).toEqual([
          ["appearance", "shared-helper", "nodes", "appearance"],
        ]);
      }
    );
  });

  test("findGraphCycles reports all distinct cycles deterministically", () => {
    const adjacency = new Map<string, Set<string>>([
      ["a", new Set(["b"])],
      ["b", new Set(["c"])],
      ["c", new Set(["a"])],
      ["d", new Set(["e"])],
      ["e", new Set(["d"])],
    ]);

    expect(findGraphCycles(["a", "b", "c", "d", "e"], adjacency)).toEqual([
      ["a", "b", "c", "a"],
      ["d", "e", "d"],
    ]);
  });
});
