import { FILL_RULE_VALUES } from "../options/option-values";

export const fillRuleStyleDescriptor = {
  getValue: (node) => node.fillRule,
  id: "fillRule",
  isEqual: Object.is,
  scopes: ["single", "multi"],
  setValue: (_node, value) => ({ fillRule: value }),
  spec: {
    id: "fillRule",
    kind: "enum",
    label: "Fill rule",
    values: FILL_RULE_VALUES,
  } as const,
};
