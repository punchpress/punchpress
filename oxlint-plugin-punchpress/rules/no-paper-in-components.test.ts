import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-paper-in-components");

rule.invalid(
  "forbids importing paper in component files",
  'import paper from "paper";\nexport const x = paper;\n',
  { filename: "apps/web/src/components/canvas/new-overlay.tsx" }
);

rule.invalid(
  "forbids importing paper subpaths in component files",
  'import { Path } from "paper/dist/paper-core";\nexport const x = Path;\n',
  { filename: "apps/web/src/components/canvas/vector-overlay.tsx" }
);

rule.valid(
  "allows paper imports in packages/engine/src",
  'import paper from "paper";\nexport const x = paper;\n',
  { filename: "packages/engine/src/vector/session.ts" }
);
