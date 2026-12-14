import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-engine-runtime-in-components");

rule.invalid(
  "forbids runtime named imports from @punchpress/engine in components",
  'import { round } from "@punchpress/engine";\nexport const x = round(1.23);\n',
  { filename: "apps/web/src/components/canvas/example.tsx" }
);

rule.invalid(
  "forbids runtime imports from @punchpress/engine subpaths in components",
  'import { getVectorPathGuideMatrix } from "@punchpress/engine/vector-path";\nexport const fn = getVectorPathGuideMatrix;\n',
  { filename: "apps/web/src/components/canvas/vector-path/example.ts" }
);

rule.invalid(
  "forbids mixed type and value specifiers in one import",
  'import { type Editor, round } from "@punchpress/engine";\nexport const f = (e: Editor) => round(e.zoom);\n',
  { filename: "apps/web/src/components/panels/example.tsx" }
);

rule.invalid(
  "forbids default runtime imports from @punchpress/engine",
  'import engine from "@punchpress/engine";\nexport const x = engine;\n',
  { filename: "apps/web/src/components/canvas/default-import.tsx" }
);

rule.invalid(
  "forbids namespace runtime imports from @punchpress/engine",
  'import * as engine from "@punchpress/engine";\nexport const x = engine;\n',
  { filename: "apps/web/src/components/canvas/ns-import.tsx" }
);

rule.invalid(
  "forbids side-effect imports from @punchpress/engine",
  'import "@punchpress/engine";\nexport const x = 1;\n',
  { filename: "apps/web/src/components/canvas/side-effect.ts" }
);

rule.invalid(
  "forbids dynamic import() of @punchpress/engine",
  'export const load = () => import("@punchpress/engine");\n',
  { filename: "apps/web/src/components/canvas/dynamic.ts" }
);

rule.invalid(
  "forbids runtime named re-exports from @punchpress/engine",
  'export { round } from "@punchpress/engine";\n',
  { filename: "apps/web/src/components/canvas/reexport.ts" }
);

rule.invalid(
  "forbids mixed type and value re-exports from @punchpress/engine",
  'export { type Editor, round } from "@punchpress/engine";\n',
  { filename: "apps/web/src/components/canvas/mixed-reexport.ts" }
);

rule.invalid(
  "forbids runtime export * from @punchpress/engine subpaths",
  'export * from "@punchpress/engine/vector-path";\n',
  { filename: "apps/web/src/components/canvas/export-all.ts" }
);

rule.valid(
  "allows import type from @punchpress/engine in components",
  'import type { Editor } from "@punchpress/engine";\nexport type E = Editor;\n',
  { filename: "apps/web/src/components/canvas/types.ts" }
);

rule.valid(
  "allows import type from @punchpress/engine subpaths in components",
  'import type { VectorMatrix2D } from "@punchpress/engine/vector-path";\nexport type M = VectorMatrix2D;\n',
  { filename: "apps/web/src/components/canvas/vector-path/types.ts" }
);

rule.valid(
  "allows inline type-only specifiers when every specifier is a type",
  'import { type Editor, type ToolId } from "@punchpress/engine";\nexport type Pair = [Editor, ToolId];\n',
  { filename: "apps/web/src/components/canvas/inline-types.ts" }
);

rule.valid(
  "allows type-only re-exports from @punchpress/engine",
  'export type { Editor } from "@punchpress/engine";\nexport { type ToolId } from "@punchpress/engine";\nexport type * from "@punchpress/engine/vector-path";\n',
  { filename: "apps/web/src/components/canvas/type-reexports.ts" }
);

rule.valid(
  "allows typeof import() in type position",
  'export type Fn = typeof import("@punchpress/engine").Editor;\n',
  { filename: "apps/web/src/components/panels/type-query.ts" }
);

rule.valid(
  "allows runtime imports from @punchpress/engine in editor-react",
  'import { round } from "@punchpress/engine";\nexport const x = round(1.5);\n',
  { filename: "apps/web/src/editor-react/bridge.ts" }
);

rule.valid(
  "allows runtime imports from @punchpress/engine in performance",
  'import { PERF_COUNTERS } from "@punchpress/engine";\nexport const c = PERF_COUNTERS;\n',
  { filename: "apps/web/src/performance/telemetry.ts" }
);

rule.valid(
  "allows runtime imports in component test files",
  'import { Editor } from "@punchpress/engine";\nexport const e = new Editor();\n',
  { filename: "apps/web/src/components/canvas/example.test.tsx" }
);
