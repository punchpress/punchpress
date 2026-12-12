import type { NodeDocument } from "@punchpress/punch-schema";
import { FILL_RULE_VALUES } from "../../document/options/option-values";

export const fillRuleStyleDescriptor = {
  getValue: (node: NodeDocument) =>
    "fillRule" in node ? node.fillRule : undefined,
  id: "fillRule",
  isEqual: Object.is,
  scopes: ["single", "multi"],
  setValue: (_node: NodeDocument, value: unknown) => ({ fillRule: value }),
  spec: {
    id: "fillRule",
    kind: "enum",
    label: "Fill rule",
    values: FILL_RULE_VALUES,
  } as const,
};
