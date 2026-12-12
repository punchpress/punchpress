import {
  createFontFaceDescriptor,
  createLocalFontDescriptor,
  type FontFaceInput,
  type LocalFontDescriptor,
  parseColor,
} from "@punchpress/punch-schema";
import type { OptionSpec } from "./option-types";

const INVALID = Symbol("invalid option value");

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
      return isFontLike(value) ? parseFont(value) : INVALID;
    default:
      return INVALID;
  }
};

export const isInvalidOptionValue = (value: unknown) => value === INVALID;

const parseFont = (value: FontFaceInput & Partial<LocalFontDescriptor>) => {
  return value.postscriptName
    ? createLocalFontDescriptor(value)
    : createFontFaceDescriptor(value);
};

const isFontLike = (value: unknown): value is { family: string } => {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { family?: unknown }).family === "string"
  );
};
