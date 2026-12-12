import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-cross-process-imports");

rule.invalid(
  "forbids web renderer importing from apps/desktop/src-electron",
  'import { openWindow } from "../../../desktop/src-electron/main";\nexport const x = openWindow;\n',
  { filename: "apps/web/src/platform/bridge.ts" }
);

rule.invalid(
  "forbids web renderer importing from @punchpress/desktop",
  'import { openWindow } from "@punchpress/desktop";\nexport const x = openWindow;\n',
  { filename: "apps/web/src/platform/bridge.ts" }
);

rule.valid(
  "allows web renderer importing @punchpress/desktop-ipc",
  'import type { PunchPressDesktopBridge } from "@punchpress/desktop-ipc";\nexport type X = PunchPressDesktopBridge;\n',
  { filename: "apps/web/src/platform/bridge.ts" }
);

rule.valid(
  "allows desktop main importing @punchpress/desktop-ipc",
  'import { DESKTOP_INVOKE_CHANNELS } from "@punchpress/desktop-ipc";\nexport const x = DESKTOP_INVOKE_CHANNELS;\n',
  { filename: "apps/desktop/src-electron/index.ts" }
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
