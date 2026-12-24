import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/no-comments");

rule.invalid(
  "forbids line comments in product source files",
  "// explain what this does\nexport const value = 1;\n",
  { filename: "packages/engine/src/new-module.ts" }
);

rule.invalid(
  "forbids block comments in product source files",
  "/* block comment */\nexport const value = 1;\n",
  { filename: "apps/web/src/new-module.ts" }
);

rule.invalid(
  "forbids a warning that says nothing",
  "// WARNING:\nexport const value = 1;\n",
  { filename: "packages/engine/src/new-module.ts" }
);

rule.invalid(
  "forbids a second line that continues a warning",
  "// WARNING: Paper draws into the active scope,\n// so restore it.\nexport const value = 1;\n",
  { filename: "packages/engine/src/new-module.ts" }
);

rule.invalid(
  "forbids a block comment warning",
  "/* WARNING: Paper draws into the active scope. */\nexport const value = 1;\n",
  { filename: "packages/engine/src/new-module.ts" }
);

rule.valid(
  "allows a one-line warning about a trap",
  "// WARNING: Paper draws into the active scope, so restore it.\nexport const value = 1;\n",
  { filename: "packages/engine/src/new-module.ts" }
);

rule.valid(
  "allows oxlint-disable comments with a reason",
  "// oxlint-disable-next-line no-bitwise -- PNG CRC math requires bitwise ops\nexport const value = 1 | 2;\n",
  { filename: "packages/render/src/crc.ts" }
);

rule.valid(
  "allows shebang directives on CLI entrypoints",
  "#!/usr/bin/env bun\nexport const value = 1;\n",
  { filename: "packages/render/src/cli.ts" }
);

rule.valid(
  "allows triple-slash reference directives",
  '/// <reference types="vite/client" />\nexport const value = 1;\n',
  { filename: "apps/web/src/vite-env.d.ts" }
);

rule.valid(
  "allows @ts-expect-error with a reason",
  "// @ts-expect-error -- Paper.js runtime field is omitted from types\nexport const value = 1;\n",
  { filename: "packages/engine/src/paper-shim.ts" }
);

rule.valid(
  "allows comments in test files",
  "// arrange the fixture\nexport const value = 1;\n",
  { filename: "packages/engine/src/new-module.test.ts" }
);
