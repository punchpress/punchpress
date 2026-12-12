import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-paper-in-components");

rule.invalid(
  "forbids importing paper in an unlisted component file",
  'import paper from "paper";\nexport const x = paper;\n',
  { filename: "apps/web/src/components/canvas/new-overlay.tsx" }
);

rule.valid(
  "allows paper import in an allowlisted legacy file within ceiling",
  'import paper from "paper";\nexport const x = paper;\n',
  {
    filename:
      "apps/web/src/components/canvas/canvas-overlay/vector-path/paper-session.ts",
    ratchets: {
      paperInComponents: {
        "apps/web/src/components/canvas/canvas-overlay/vector-path/paper-session.ts": 1,
      },
    },
  }
);

rule.invalid(
  "forbids exceeding the paper import ceiling in an allowlisted file",
  'import paper from "paper";\nimport { Path } from "paper";\nexport const x = [paper, Path];\n',
  {
    filename:
      "apps/web/src/components/canvas/canvas-overlay/vector-path/paper-session.ts",
    ratchets: {
      paperInComponents: {
        "apps/web/src/components/canvas/canvas-overlay/vector-path/paper-session.ts": 1,
      },
    },
  }
);

rule.valid(
  "allows paper imports in packages/engine/src",
  'import paper from "paper";\nexport const x = paper;\n',
  { filename: "packages/engine/src/vector/session.ts" }
);
