import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-react-in-engine");

rule.invalid(
  "forbids importing react in packages/engine/src",
  'import { useState } from "react";\nexport const x = useState;\n',
  { filename: "packages/engine/src/foo.ts" }
);

rule.invalid(
  "forbids importing react-dom in packages/punch-schema/src",
  'import { createRoot } from "react-dom/client";\nexport const x = createRoot;\n',
  { filename: "packages/punch-schema/src/bar.ts" }
);

rule.invalid(
  "forbids importing react/jsx-runtime in packages/store/src",
  'import { jsx } from "react/jsx-runtime";\nexport const x = jsx;\n',
  { filename: "packages/store/src/baz.ts" }
);

rule.valid(
  "allows react imports in apps/web/src",
  'import { useState } from "react";\nexport const x = useState;\n',
  { filename: "apps/web/src/components/button.tsx" }
);

rule.valid(
  "allows non-react imports in packages/engine/src",
  'import { Store } from "@punchpress/store";\nexport const x = Store;\n',
  { filename: "packages/engine/src/foo.ts" }
);
