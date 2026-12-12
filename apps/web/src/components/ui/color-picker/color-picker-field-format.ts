import type { FocusEvent as ReactFocusEvent } from "react";
import { formatStorageValue, parseColorValue } from "./color-picker-value";

export const CHECKERBOARD_STYLE = {
  backgroundColor: "var(--color-white)",
  backgroundImage:
    "conic-gradient(var(--color-neutral-200) 0 25%, var(--color-white) 0 50%, var(--color-neutral-200) 0 75%, var(--color-white) 0)",
  backgroundSize: "8px 8px",
} as const;

export const TRIGGER_SIZE_CLASSES = {
  field:
    "text-(length:--field-text) h-(--field-height) rounded-(--field-radius) ps-[calc((var(--field-height)-var(--field-swatch))/2-1px)]",
};

export const SWATCH_SIZE_CLASSES = {
  field: "size-(--field-swatch) rounded-(--field-swatch-radius)",
};

const HASH_PREFIX_REGEX = /^#/;

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

const to2Hex = (value: number) =>
  Math.round(Math.max(0, Math.min(255, value)))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();

export const trimHashPrefix = (input: string) =>
  input.replace(HASH_PREFIX_REGEX, "");

export const getHexDraftValue = (input: string | null | undefined) => {
  const parsed = parseColorValue(input);

  if (!parsed) {
    return trimHashPrefix(input ?? "");
  }

  return `${to2Hex(parsed.r)}${to2Hex(parsed.g)}${to2Hex(parsed.b)}`;
};

export const getOpacityDraftValue = (input: string | null | undefined) => {
  const parsed = parseColorValue(input);

  if (!parsed) {
    return "100";
  }

  return String(Math.round(parsed.a * 100));
};

export const formatColorWithOpacity = (
  colorInput: string,
  opacityInput: string
) => {
  const parsed = parseColorValue(colorInput);
  const opacity = clampPercent(Number.parseFloat(opacityInput));

  if (!(parsed && Number.isFinite(opacity))) {
    return null;
  }

  return formatStorageValue({
    ...parsed,
    a: opacity / 100,
  });
};

export const selectInputText = (event: ReactFocusEvent<HTMLInputElement>) => {
  event.currentTarget.select();
};
