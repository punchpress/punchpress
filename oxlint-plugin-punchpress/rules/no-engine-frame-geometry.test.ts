import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-engine-frame-geometry");

const invalidCases: Readonly<Record<string, string>> = {
  "packages/engine/src/nodes/placement/editor-call.ts":
    "export const a = (editor: any, id: string) => editor.getNodeTransformFrame(id);\n",
  "packages/engine/src/nodes/render-tree/render-frame-source.ts":
    "export const a = (source: any, id: string) => source.getRenderFrame(id)?.bounds;\n",
  "packages/engine/src/selection/this-call.ts":
    "export class A { f(id: string) { return (this as any).getNodeFrame(id); } }\n",
  "packages/engine/src/selection/transform/bare-call.ts":
    "export const a = (ids: string[]) => getSelectionTransformFrame(ids);\n",
  "packages/engine/src/tools/optional-chain.ts":
    "export const a = (editor: any, id: string) => editor.getNodeRenderFrame(id)?.bounds;\n",
  "packages/engine/src/tools/optional-member.ts":
    "export const a = (editor: any, id: string) => editor?.getNodeSelectionFrame(id);\n",
  "packages/engine/src/tools/nodes-facet-frame.ts":
    "export const a = (editor: any, id: string) => editor.nodes.getFrame(id);\n",
  "packages/engine/src/tools/nodes-facet-selection-frame.ts":
    "export const a = (editor: any, id: string) => editor.nodes.getSelectionFrame(id);\n",
  "packages/engine/src/tools/nodes-facet-transform-frame.ts":
    "export const a = (editor: any, id: string) => editor.nodes.getTransformFrame(id);\n",
};

const validCases: Readonly<Record<string, string>> = {
  "packages/engine/src/debug-dump.ts":
    "export const a = (editor: any, ids: string[]) => editor.getSelectionTransformFrame(ids);\n",
  "packages/engine/src/editor.ts":
    "export class Editor { f(id: string) { return (this as any).getNodeTransformFrame(id); } }\n",
  "packages/engine/src/nodes/placement/local-bounds.ts":
    "export const a = (editor: any, id: string) => [editor.getNodeRenderBounds(id), editor.getNodeTransformBounds(id)];\n",
  "packages/engine/src/nodes/placement/world-bounds.ts":
    "export const a = (editor: any, id: string) => [editor.getNodeWorldBounds(id), editor.getNodeWorldCorners(id)];\n",
  "packages/engine/src/nodes/render-tree/similar-name.ts":
    "export const a = (node: any, geometry: any) => getNodeFrameFromGeometry(node, geometry, 'render');\n",
  "packages/engine/src/nodes/text/frame.ts":
    "export const a = (editor: any, id: string) => editor.getNodeFrame(id);\n",
  "packages/engine/src/selection/queries/frames.ts":
    "export const a = (editor: any, id: string) => editor.getNodeRenderFrame(id)?.bounds;\n",
  "packages/engine/src/selection/transform/suppressed-call.ts": [
    "// oxlint-disable-next-line punchpress/no-engine-frame-geometry -- pivot is the unrotated frame center",
    "export const a = (editor: any, ids: string[]) => editor.getSelectionTransformFrame(ids);",
    "",
  ].join("\n"),
  "packages/engine/src/selection/uncalled-property.ts":
    "export const a = (editor: any) => ({ getNodeFrame: editor.getNodeFrame });\n",
};

for (const [filename, source] of Object.entries(invalidCases)) {
  rule.invalid(`flags ${filename}`, source, { filename });
}

for (const [filename, source] of Object.entries(validCases)) {
  rule.valid(`allows ${filename}`, source, { filename });
}
