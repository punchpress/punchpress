import {
  createLocalFontDescriptor,
  parseColor,
} from "@punchpress/punch-schema";
import type { OptionSpec } from "./option-types";

const INVALID = Symbol("invalid option value");

// Parses host input against its spec: finite numbers clamp to the range,
// enums must be listed, colors parse to canonical `#rrggbb`. Invalid input returns `INVALID`.
export const parseOptionValue = (spec: OptionSpec, value: unknown) => {
  switch (spec.kind) {
    case "number":
    case "range":
      return typeof value === "number" && Number.isFinite(value)
        ? Math.min(
            spec.max ?? Number.POSITIVE_INFINITY,
            Math.max(spec.min ?? Number.NEGATIVE_INFINITY, value)
          )
        : INVALID;
    case "enum":
      return spec.values.some((entry) => entry.value === value)
        ? value
        : INVALID;
    case "bool":
      return typeof value === "boolean" ? value : INVALID;
    case "color":
      if (value === null && spec.allowNone) {
        return null;
      }
      return parseColor(value)?.color ?? INVALID;
    case "font":
      return isFontLike(value) ? createLocalFontDescriptor(value) : INVALID;
    default:
      return INVALID;
  }
};

export const isInvalidOptionValue = (value: unknown) => value === INVALID;

const isFontLike = (value: unknown): value is { family: string } => {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { family?: unknown }).family === "string"
  );
};
