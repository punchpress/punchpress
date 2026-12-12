import {
  getOptionSpec,
  isInvalidOptionValue,
  type OptionSpec,
  parseOptionValue,
} from "@punchpress/engine";
import { AgentOpError } from "./working-copy";

// Op fields that are also host options (the embed's `OptionSpec`s) parse
// through the same spec, so an agent and a host's panel share one range,
// unit, and color format. Numbers clamp to the range as a panel's do.
export const OPTION_ID_BY_FIELD = {
  background: "background",
  cornerRadius: "cornerRadius",
  fill: "fillColor",
  fontSize: "fontSize",
  opacity: "opacity",
} as const;

export const parseOptionFields = <T extends Record<string, unknown>>(
  fields: T
): T => {
  const parsed: Record<string, unknown> = { ...fields };

  for (const [field, optionId] of Object.entries(OPTION_ID_BY_FIELD)) {
    if (fields[field] === undefined) {
      continue;
    }

    const spec = getOptionSpec(optionId);

    if (!spec) {
      continue;
    }

    const value = parseOptionValue(spec, fields[field]);

    if (isInvalidOptionValue(value)) {
      throw new AgentOpError(`${field} must be ${describeOptionSpec(spec)}.`);
    }

    parsed[field] = value;
  }

  return parsed as T;
};

export const describeOptionSpec = (spec: OptionSpec) => {
  switch (spec.kind) {
    case "number":
    case "range":
      return [
        "a number",
        spec.min === undefined ? null : `from ${spec.min}`,
        spec.max === undefined ? null : `to ${spec.max}`,
        spec.unit === "percent" ? "(0..1, shown as %)" : spec.unit,
      ]
        .filter(Boolean)
        .join(" ");
    case "enum":
      return `one of ${spec.values.map((entry) => entry.value).join(", ")}`;
    case "color":
      return spec.allowNone ? "a CSS color or null" : "a CSS color";
    case "bool":
      return "true or false";
    case "font":
      return "a font from list_fonts";
  }
};

export const OPTION_FIELDS = Object.keys(
  OPTION_ID_BY_FIELD
) as (keyof typeof OPTION_ID_BY_FIELD)[];
