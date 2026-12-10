import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const repoRoot = resolve(import.meta.dir, "../..");
const biome = join(repoRoot, "apps/web/node_modules/.bin/biome");
const configPath = join(import.meta.dir, "biome.jsonc");
const message = "Frames are overlay output; their bounds are unrotated.";

const invalid = {
  "packages/engine/src/placement/editor-call.ts":
    "export const a = (editor, id) => editor.getNodeTransformFrame(id);",
  "packages/engine/src/selection/this-call.ts":
    "export class A { f(id) { return this.getNodeFrame(id); } }",
  "packages/engine/src/transform/bare-call.ts":
    "export const a = (ids) => getSelectionTransformFrame(ids);",
  "packages/engine/src/tools/optional-chain.ts":
    "export const a = (editor, id) => editor.getNodeRenderFrame(id)?.bounds;",
  "packages/engine/src/tools/optional-member.ts":
    "export const a = (editor, id) => editor?.getNodeSelectionFrame(id);",
  "packages/engine/src/render-tree/render-frame-source.ts":
    "export const a = (source, id) => source.getRenderFrame(id)?.bounds;",
};

const valid = {
  "packages/engine/src/placement/world-bounds.ts":
    "export const a = (editor, id) => [editor.getNodeWorldBounds(id), editor.getNodeWorldCorners(id)];",
  "packages/engine/src/placement/local-bounds.ts":
    "export const a = (editor, id) => [editor.getNodeRenderBounds(id), editor.getNodeTransformBounds(id)];",
  "packages/engine/src/selection/uncalled-property.ts":
    "export const a = (editor) => ({ getNodeFrame: editor.getNodeFrame });",
  "packages/engine/src/render-tree/similar-name.ts":
    "export const a = (node, geometry) => getNodeFrameFromGeometry(node, geometry, 'render');",
  "packages/engine/src/transform/suppressed-call.ts": [
    "// biome-ignore lint/plugin/no-engine-frame-geometry: pivot is the unrotated frame center",
    "export const a = (editor, ids) => editor.getSelectionTransformFrame(ids);",
  ].join("\n"),
  "packages/engine/src/queries/frames.ts":
    "export const a = (editor, id) => editor.getNodeRenderFrame(id)?.bounds;",
  "packages/engine/src/nodes/text/frame.ts":
    "export const a = (editor, id) => editor.getNodeFrame(id);",
  "packages/engine/src/editor.ts":
    "export class Editor { f(id) { return this.getNodeTransformFrame(id); } }",
  "packages/engine/src/debug-dump.ts":
    "export const a = (editor, ids) => editor.getSelectionTransformFrame(ids);",
};

const fixtureRoot = mkdtempSync(join(tmpdir(), "no-engine-frame-geometry-"));

for (const [path, source] of Object.entries({ ...invalid, ...valid })) {
  const file = join(fixtureRoot, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${source}\n`);
}

const lint = () => {
  const result = Bun.spawnSync(
    [biome, "lint", "--config-path", configPath, "--reporter=json", "."],
    { cwd: fixtureRoot }
  );
  const report = JSON.parse(result.stdout.toString());
  return report.diagnostics
    .filter((diagnostic) => diagnostic.message.startsWith(message))
    .map((diagnostic) => diagnostic.location.path);
};

const flaggedFiles = lint();

afterAll(() => {
  rmSync(fixtureRoot, { force: true, recursive: true });
});

describe("no-engine-frame-geometry", () => {
  test.each(Object.keys(invalid))("flags %s", (path) => {
    expect(flaggedFiles).toContain(path);
  });

  test.each(Object.keys(valid))("allows %s", (path) => {
    expect(flaggedFiles).not.toContain(path);
  });
});
