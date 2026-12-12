import { beforeAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { Glob } from "bun";
import {
  extractTagsFromSpecSource,
  formatE2ECommand,
  isDomainTag,
  scanE2ESpecTags,
} from "./e2e-tags.ts";
import { normalizeInputPath, resolveTestTargets } from "./resolver.ts";
import { E2E_SMOKE_TAG } from "./types.ts";

const ROOT_DIR = resolve(import.meta.dir, "../..");

describe("test-for targeting", () => {
  test("resolves direct reverse-import tests for desktop electron modules", () => {
    const result = resolveTestTargets(
      ["apps/desktop/src-electron/document-files.ts"],
      ROOT_DIR
    );

    expect(result.unitTests).toContain(
      "apps/desktop/src-electron/document-files.test.ts"
    );
    expect(result.unitTests).toContain(
      "apps/desktop/src-electron/index.test.ts"
    );
    expect(result.unitTests.length).toBeLessThan(10);
    expect(result.e2eTags).toContain("@workspace");
    expect(result.commands.e2e).toBe("bun run test:e2e -- --grep @workspace");
  });

  test("narrows package barrel fanout for engine domain files", () => {
    const result = resolveTestTargets(
      ["packages/engine/src/nodes/text/warp-engine.ts"],
      ROOT_DIR
    );

    expect(result.unitTests.length).toBeGreaterThan(0);
    expect(result.unitTests.length).toBeLessThan(25);
    expect(result.unitTests).toContain(
      "apps/web/tests/editor-contract/text-arch-path.test.ts"
    );
    expect(result.unitTests).toContain(
      "apps/web/tests/editor-contract/document/svg-warps-and-hydration.test.ts"
    );
    expect(result.e2eTags).toEqual(["@text"]);
    expect(result.e2eSpecs.length).toBeGreaterThan(0);
    expect(result.commands.e2e).toBe("bun run test:e2e -- --grep @text");
  });

  test("targets focused vector-path tests for engine and canvas vector overlay modules", () => {
    const engineResult = resolveTestTargets(
      ["packages/engine/src/tools/vector-path/paper-session-tool.ts"],
      ROOT_DIR
    );

    expect(engineResult.unitTests.length).toBeGreaterThan(0);
    expect(engineResult.unitTests.length).toBeLessThan(25);
    expect(engineResult.unitTests).toContain(
      "apps/web/tests/vector-endpoint-close.test.ts"
    );
    expect(engineResult.unitTests).toContain(
      "apps/web/tests/editor-contract/vector-path-selection-chrome.test.ts"
    );
    expect(engineResult.e2eTags).toEqual(["@vector"]);
    expect(engineResult.commands.e2e).toBe(
      "bun run test:e2e -- --grep @vector"
    );

    const overlayResult = resolveTestTargets(
      ["apps/web/src/components/canvas/canvas-overlay/vector-path/editor.tsx"],
      ROOT_DIR
    );

    expect(overlayResult.unitTests.length).toBeGreaterThan(0);
    expect(overlayResult.unitTests.length).toBeLessThan(25);
    expect(overlayResult.unitTests).toContain(
      "apps/web/tests/editor-contract/vector-path-edit-escape.test.ts"
    );
    expect(overlayResult.e2eTags).toEqual(["@vector"]);
    expect(overlayResult.commands.e2e).toBe(
      "bun run test:e2e -- --grep @vector"
    );
  });

  test("falls back to full editor-contract suite for core infrastructure files", () => {
    const storeResult = resolveTestTargets(
      ["packages/store/src/store.ts"],
      ROOT_DIR
    );
    const editorResult = resolveTestTargets(
      ["packages/engine/src/editor.ts"],
      ROOT_DIR
    );

    expect(storeResult.unitTests.length).toBeGreaterThan(100);
    expect(editorResult.unitTests.length).toBeGreaterThan(100);
    expect(storeResult.e2eTags).toEqual([E2E_SMOKE_TAG]);
    expect(storeResult.commands.e2e).toBe("bun run test:smoke");
  });

  test("normalizes absolute and dot-relative input paths", () => {
    expect(
      normalizeInputPath(
        `${ROOT_DIR}/packages/engine/src/nodes/text/warp-engine.ts`,
        ROOT_DIR
      )
    ).toBe("packages/engine/src/nodes/text/warp-engine.ts");
    expect(normalizeInputPath("./scripts/test-for/cli.ts", ROOT_DIR)).toBe(
      "scripts/test-for/cli.ts"
    );
  });

  test("formats E2E commands cleanly for single, multiple, smoke, and embed tags", () => {
    expect(formatE2ECommand([])).toBeNull();
    expect(formatE2ECommand(["@embed"])).toBe("bun run test:e2e:embed");
    expect(formatE2ECommand(["@smoke"])).toBe("bun run test:smoke");
    expect(formatE2ECommand(["@text"])).toBe(
      "bun run test:e2e -- --grep @text"
    );
    expect(formatE2ECommand(["@text", "@vector"])).toBe(
      'bun run test:e2e -- --grep "@text|@vector"'
    );
  });

  let cliJsonOutput: {
    status: number | null;
    stdout: string;
  };

  beforeAll(() => {
    const child = spawnSync(
      "bun",
      [
        "scripts/test-for/cli.ts",
        "apps/desktop/src-electron/document-files.ts",
        "--json",
      ],
      { cwd: ROOT_DIR, encoding: "utf8" }
    );
    cliJsonOutput = { status: child.status, stdout: child.stdout };
  });

  test("emits valid structured JSON from the CLI with --json", () => {
    expect(cliJsonOutput.status).toBe(0);
    const parsed = JSON.parse(cliJsonOutput.stdout) as {
      commands: { e2e: string | null; unit: string | null };
      e2eSpecs: string[];
      e2eTags: string[];
      inputs: string[];
      unitTests: string[];
    };
    expect(parsed.inputs).toEqual([
      "apps/desktop/src-electron/document-files.ts",
    ]);
    expect(parsed.unitTests).toContain(
      "apps/desktop/src-electron/document-files.test.ts"
    );
    expect(parsed.e2eTags).toEqual(["@workspace"]);
    expect(parsed.e2eSpecs.length).toBeGreaterThan(0);
    expect(parsed.commands.unit).toContain("bun test ");
    expect(parsed.commands.e2e).toBe("bun run test:e2e -- --grep @workspace");
  });

  test("extracts both single-string and array Playwright tag annotations", () => {
    const source = `
      test("a", { tag: "@text" }, async () => {});
      test("b", { tag: ["@vector", "@smoke"] }, async () => {});
    `;
    expect(extractTagsFromSpecSource(source)).toEqual([
      "@smoke",
      "@text",
      "@vector",
    ]);
  });
});

describe("E2E domain tag hygiene", () => {
  test("every Playwright spec under apps/web/tests/e2e/ carries at least one domain tag", () => {
    const specTags = scanE2ESpecTags(ROOT_DIR);
    const e2eSpecs = [
      ...new Glob("apps/web/tests/e2e/*.spec.ts").scanSync({
        cwd: ROOT_DIR,
        onlyFiles: true,
      }),
    ]
      .map((entry) => entry.split("\\").join("/"))
      .sort();

    expect(e2eSpecs.length).toBeGreaterThan(0);

    const untagged: string[] = [];
    for (const specPath of e2eSpecs) {
      const tags = specTags.get(specPath) ?? [];
      if (!tags.some((tag) => isDomainTag(tag))) {
        untagged.push(specPath);
      }
    }

    expect(untagged).toEqual([]);
  });

  test("the smoke suite spans at least 12 core specs", () => {
    const specTags = scanE2ESpecTags(ROOT_DIR);
    const smokeSpecs = [...specTags.entries()]
      .filter(([, tags]) => tags.includes(E2E_SMOKE_TAG))
      .map(([specPath]) => specPath);

    expect(smokeSpecs.length).toBeGreaterThanOrEqual(12);
    expect(smokeSpecs.length).toBeLessThanOrEqual(15);
  });
});
