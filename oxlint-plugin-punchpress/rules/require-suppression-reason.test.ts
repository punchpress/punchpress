import { createRuleHarness } from "../test/harness.ts";

const rule = createRuleHarness("punchpress/require-suppression-reason");

rule.valid(
  "accepts a disable comment with a reason",
  "const value = 1;\n// oxlint-disable-next-line no-unused-vars -- kept for the fixture shape\nconst unused = value;\n"
);

rule.invalid(
  "rejects a disable comment with no reason",
  "// oxlint-disable-next-line no-unused-vars\nconst unused = 1;\n"
);

rule.invalid(
  "rejects a disable comment with an overly short reason",
  "// oxlint-disable-next-line no-unused-vars -- short\nconst unused = 1;\n"
);
