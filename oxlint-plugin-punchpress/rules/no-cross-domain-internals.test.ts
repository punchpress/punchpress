import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-cross-domain-internals");

rule.invalid(
  "forbids value import of another domain internal file",
  'import { getNodeAppearance } from "../appearance/node-appearance";\nexport const x = getNodeAppearance;\n',
  { filename: "packages/engine/src/nodes/model.ts" }
);

rule.invalid(
  "forbids deeply nested relative import of another domain internal file",
  'import type { NodePatch } from "../../document/state/store/editor-store-types";\nexport type X = NodePatch;\n',
  { filename: "packages/engine/src/tools/editing/editing-actions.ts" }
);

rule.invalid(
  "forbids type-only re-export from another domain internal file",
  'export type { RasterRect } from "../../raster/contracts";\n',
  { filename: "packages/engine/src/appearance/masks/mask-plan.ts" }
);

rule.invalid(
  "forbids namespace re-export from another domain internal file",
  'export * from "../selection/selection-bounds";\n',
  { filename: "packages/engine/src/viewport/viewport-focus.ts" }
);

rule.invalid(
  "forbids dynamic import of another domain internal file",
  'export const load = () => import("../document/svg-export/svg-export");\n',
  { filename: "packages/engine/src/tools/export-action.ts" }
);

rule.invalid(
  "forbids import of nested subdirectory index inside another domain",
  'import { foo } from "../../tools/vector-path/index";\nexport const x = foo;\n',
  { filename: "packages/engine/src/document/path/action.ts" }
);

rule.invalid(
  "forbids TypeScript import() type referencing another domain internal file",
  'export type X = import("../document/state/store/editor-store-types").NodePatch;\n',
  { filename: "packages/engine/src/selection/selection-actions.ts" }
);

rule.valid(
  "allows value import from another domain public barrel",
  'import { getNodeAppearance } from "../../appearance";\nexport const x = getNodeAppearance;\n',
  { filename: "packages/engine/src/nodes/shape/model.ts" }
);

rule.valid(
  "allows type import from another domain public barrel",
  'import type { NodePatch } from "../../document";\nexport type X = NodePatch;\n',
  { filename: "packages/engine/src/tools/editing/editing-actions.ts" }
);

rule.valid(
  "allows explicit index barrel import from another domain",
  'import { getSelectionBounds } from "../selection/index";\nexport const x = getSelectionBounds;\n',
  { filename: "packages/engine/src/viewport/viewport-focus.ts" }
);

rule.valid(
  "allows imports within the same domain across nested directories",
  'import { clamp } from "../primitives/math";\nimport { getNodeX } from "./model";\nexport const x = [clamp, getNodeX];\n',
  { filename: "packages/engine/src/nodes/text/warp-engine.ts" }
);

rule.valid(
  "allows imports to root engine files",
  'import { MAX_ZOOM } from "../constants";\nimport type { Editor } from "../editor";\nimport type { EditorFields } from "../editor-types";\nimport { getEditorDebugDump } from "../debug-dump";\nexport type X = Editor | EditorFields;\nexport const y = [MAX_ZOOM, getEditorDebugDump];\n',
  { filename: "packages/engine/src/viewport/viewport-focus.ts" }
);

rule.valid(
  "allows imports to external packages and workspace packages",
  'import type { NodeDocument } from "@punchpress/punch-schema";\nexport type X = NodeDocument;\n',
  { filename: "packages/engine/src/nodes/node-tree.ts" }
);

rule.valid(
  "allows root engine files to wire internal domain slices",
  'import { editorDocumentSlice } from "./document/editor-document-slice";\nexport const x = editorDocumentSlice;\n',
  { filename: "packages/engine/src/editor.ts" }
);

rule.valid(
  "ignores files outside packages/engine/src",
  'import { getNodeWorldPoint } from "../../../../packages/engine/src/nodes/primitives/rotation";\nexport const x = getNodeWorldPoint;\n',
  { filename: "apps/web/tests/editor-contract/vector-pen-authoring.test.ts" }
);
