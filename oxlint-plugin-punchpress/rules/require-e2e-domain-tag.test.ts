import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/require-e2e-domain-tag", {
  filename: "apps/web/tests/e2e/new-flow.spec.ts",
});

rule.invalid(
  "requires a tag in a browser spec",
  'test("draws", async () => {});\n'
);

rule.invalid(
  "does not count the smoke tag as a domain",
  'test("draws", { tag: ["@smoke"] }, async () => {});\n'
);

rule.invalid(
  "rejects a domain that does not exist",
  'test("draws", { tag: "@drawing" }, async () => {});\n'
);

rule.valid(
  "accepts one domain tag",
  'test("draws", { tag: "@vector" }, async () => {});\n'
);

rule.valid(
  "accepts a domain tag beside the smoke tag",
  'test("draws", { tag: ["@smoke", "@vector"] }, async () => {});\n'
);

rule.valid("ignores helpers beside the specs", "export const draw = 1;\n", {
  filename: "apps/web/tests/e2e/helpers/draw.ts",
});
