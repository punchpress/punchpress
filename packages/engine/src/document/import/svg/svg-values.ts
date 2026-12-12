import type { Point } from "./svg-matrix";

const LENGTH_PATTERN =
  /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)$/i;
const LIST_SEPARATOR = /[\s,]+/;
const DEGREES = Math.PI / 180;

const UNIT_SCALE: Record<string, number> = {
  "": 1,
  cm: 96 / 2.54,
  in: 96,
  mm: 96 / 25.4,
  pc: 16,
  pt: 96 / 72,
  px: 1,
};

export const parseLength = (
  value: string | null | undefined,
  { fontSize = 16, percentOf = 0 } = {}
): number | null => {
  const match = value?.trim().match(LENGTH_PATTERN);

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  if (unit === "%") {
    return (amount / 100) * percentOf;
  }

  if (unit === "em") {
    return amount * fontSize;
  }

  return unit in UNIT_SCALE ? amount * UNIT_SCALE[unit] : null;
};

export const parseNumberList = (value: string | null | undefined) => {
  return (value ?? "")
    .trim()
    .split(LIST_SEPARATOR)
    .filter(Boolean)
    .map(Number)
    .filter(Number.isFinite);
};

export const parseLengthList = (
  value: string | null | undefined,
  options: { fontSize?: number; percentOf?: number }
) => {
  return (value ?? "")
    .trim()
    .split(LIST_SEPARATOR)
    .map((entry) => parseLength(entry, options))
    .filter((entry): entry is number => entry !== null);
};

export const roundValue = (value: number) =>
  Math.round(value * 1000) / 1000 + 0;

export const placeNode = (
  origin: Point,
  pivot: Point,
  {
    rotation,
    scaleX,
    scaleY,
  }: { rotation: number; scaleX: number; scaleY: number }
) => {
  const cos = Math.cos(rotation * DEGREES);
  const sin = Math.sin(rotation * DEGREES);
  const fx = pivot.x * scaleX;
  const fy = pivot.y * scaleY;

  return {
    rotation,
    scaleX: roundValue(scaleX),
    scaleY: roundValue(scaleY),
    x: roundValue(origin.x - pivot.x + cos * fx - sin * fy),
    y: roundValue(origin.y - pivot.y + sin * fx + cos * fy),
  };
};
