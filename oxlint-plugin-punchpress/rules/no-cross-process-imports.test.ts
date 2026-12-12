import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-cross-process-imports");

rule.invalid(
  "forbids web renderer importing from apps/desktop/src-electron",
  'import { openWindow } from "../../../desktop/src-electron/main";\nexport const x = openWindow;\n',
  { filename: "apps/web/src/platform/bridge.ts" }
);

rule.valid(
  "allows web renderer importing a dedicated ipc-contract module",
  'import type { DesktopIpc } from "../../../desktop/src-electron/ipc-contract";\nexport type X = DesktopIpc;\n',
  { filename: "apps/web/src/platform/bridge.ts" }
);

rule.invalid(
  "forbids desktop main importing from apps/web/src",
  'import { App } from "../../web/src/app";\nexport const x = App;\n',
  { filename: "apps/desktop/src-electron/main.ts" }
);

rule.invalid(
  "forbids desktop main importing react",
  'import { useState } from "react";\nexport const x = useState;\n',
  { filename: "apps/desktop/src-electron/main.ts" }
);

rule.valid(
  "allows desktop main importing node builtins and shared packages",
  'import { join } from "node:path";\nexport const x = join;\n',
  { filename: "apps/desktop/src-electron/main.ts" }
);
