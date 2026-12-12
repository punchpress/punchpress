import type { RasterStrokeSettings } from "../raster/contracts";

export const DEFAULT_BRUSH_SETTINGS: RasterStrokeSettings = {
  angle: 0,
  angleJitter: 0,
  color: "#111111",
  flow: 1,
  hardness: 1,
  opacity: 1,
  roundness: 1,
  scatter: 0,
  seed: 1,
  size: 24,
  sizeJitter: 0,
  smoothing: 0.1,
  spacing: 0,
  tip: { kind: "round" },
};

const BRUSH_ANGLE_RANGE = { max: 180, min: -180 };
// Dab diameter in document units. The ceiling matches large print artboards
// (4500 × 5400), where erasing whole words needs a brush thousands wide.
export const BRUSH_SIZE_RANGE = { max: 5000, min: 1 };

// Bracket-key steps grow with the brush so small brushes stay precise and
// large ones change in useful increments. Each tier applies below `below`.
const BRUSH_SIZE_STEP_TIERS = [
  { below: 10, step: 1 },
  { below: 100, step: 10 },
  { below: 200, step: 25 },
  { below: 300, step: 50 },
  { below: 1000, step: 100 },
  { below: Number.POSITIVE_INFINITY, step: 250 },
];
const BRUSH_ROUNDNESS_RANGE = { max: 1, min: 0.01 };
const BRUSH_UNIT_RANGE = { max: 1, min: 0 };
const BRUSH_SPACING_RANGE = { max: 2, min: 0 };
const BRUSH_SEED_RANGE = { max: 0xffff_ffff, min: 0 };

const HEX_COLOR_REGEX = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const RGB_COLOR_REGEX = /^rgba?\(\s*([^)]+)\)$/i;

const clamp = (value: number, min: number, max: number) => {
  return Math.min(max, Math.max(min, value));
};

const roundSetting = (value: number, precision = 3) => {
  const multiplier = 10 ** precision;

  return Math.round(value * multiplier) / multiplier;
};

const expandShortHex = (hex: string) => {
  return hex
    .split("")
    .map((part) => `${part}${part}`)
    .join("");
};

const normalizeHexColor = (value: string) => {
  const match = value.trim().match(HEX_COLOR_REGEX);

  if (!match) {
    return null;
  }

  const hex = match[1].length === 3 ? expandShortHex(match[1]) : match[1];

  return `#${hex.toUpperCase()}`;
};

const parseRgbColor = (value: string) => {
  const match = value.trim().match(RGB_COLOR_REGEX);

  if (!match) {
    return null;
  }

  const parts = match[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map((part) => Number.parseFloat(part));

  if (parts.length < 3 || parts.slice(0, 3).some(Number.isNaN)) {
    return null;
  }

  return {
    b: clamp(parts[2], 0, 255),
    g: clamp(parts[1], 0, 255),
    r: clamp(parts[0], 0, 255),
  };
};

export const getBrushColorRgb = (
  color: string | null | undefined
): { b: number; g: number; r: number } => {
  const normalizedHex = normalizeHexColor(color || "");

  if (normalizedHex) {
    const hex = normalizedHex.slice(1);

    return {
      b: Number.parseInt(hex.slice(4, 6), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      r: Number.parseInt(hex.slice(0, 2), 16),
    };
  }

  return (
    parseRgbColor(color || "") || getBrushColorRgb(DEFAULT_BRUSH_SETTINGS.color)
  );
};

const normalizeBrushColor = (color: unknown, fallback: string) => {
  if (typeof color !== "string") {
    return fallback;
  }

  const normalizedHex = normalizeHexColor(color);

  if (normalizedHex) {
    return normalizedHex;
  }

  return parseRgbColor(color) ? color : fallback;
};

const normalizeBrushNumber = (
  value: unknown,
  range: { max: number; min: number },
  fallback: number
) => {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return roundSetting(clamp(numberValue, range.min, range.max));
};

export const normalizeBrushSettings = (
  patch: Partial<RasterStrokeSettings> & Record<string, unknown>,
  baseSettings: RasterStrokeSettings = DEFAULT_BRUSH_SETTINGS
) => {
  const nextSettings = { ...baseSettings };

  if (Object.hasOwn(patch, "angle")) {
    nextSettings.angle = normalizeBrushNumber(
      patch.angle,
      BRUSH_ANGLE_RANGE,
      baseSettings.angle
    );
  }

  if (Object.hasOwn(patch, "angleJitter")) {
    nextSettings.angleJitter = normalizeBrushNumber(
      patch.angleJitter,
      BRUSH_UNIT_RANGE,
      baseSettings.angleJitter
    );
  }

  if (Object.hasOwn(patch, "color")) {
    nextSettings.color = normalizeBrushColor(patch.color, baseSettings.color);
  }

  if (Object.hasOwn(patch, "flow")) {
    nextSettings.flow = normalizeBrushNumber(
      patch.flow,
      BRUSH_UNIT_RANGE,
      baseSettings.flow
    );
  }

  if (Object.hasOwn(patch, "hardness")) {
    nextSettings.hardness = normalizeBrushNumber(
      patch.hardness,
      BRUSH_UNIT_RANGE,
      baseSettings.hardness
    );
  }

  if (Object.hasOwn(patch, "opacity")) {
    nextSettings.opacity = normalizeBrushNumber(
      patch.opacity,
      BRUSH_UNIT_RANGE,
      baseSettings.opacity
    );
  }

  if (Object.hasOwn(patch, "roundness")) {
    nextSettings.roundness = normalizeBrushNumber(
      patch.roundness,
      BRUSH_ROUNDNESS_RANGE,
      baseSettings.roundness
    );
  }

  if (Object.hasOwn(patch, "scatter")) {
    nextSettings.scatter = normalizeBrushNumber(
      patch.scatter,
      BRUSH_UNIT_RANGE,
      baseSettings.scatter
    );
  }

  if (Object.hasOwn(patch, "seed")) {
    nextSettings.seed = Math.round(
      normalizeBrushNumber(patch.seed, BRUSH_SEED_RANGE, baseSettings.seed)
    );
  }

  if (Object.hasOwn(patch, "size")) {
    nextSettings.size = normalizeBrushNumber(
      patch.size,
      BRUSH_SIZE_RANGE,
      baseSettings.size
    );
  }

  if (Object.hasOwn(patch, "spacing")) {
    nextSettings.spacing = normalizeBrushNumber(
      patch.spacing,
      BRUSH_SPACING_RANGE,
      baseSettings.spacing
    );
  }

  if (Object.hasOwn(patch, "sizeJitter")) {
    nextSettings.sizeJitter = normalizeBrushNumber(
      patch.sizeJitter,
      BRUSH_UNIT_RANGE,
      baseSettings.sizeJitter
    );
  }

  if (Object.hasOwn(patch, "smoothing")) {
    nextSettings.smoothing = normalizeBrushNumber(
      patch.smoothing,
      BRUSH_UNIT_RANGE,
      baseSettings.smoothing
    );
  }

  if (Object.hasOwn(patch, "tip")) {
    const tip = patch.tip;

    if (tip?.kind === "round") {
      nextSettings.tip = { kind: "round" };
    } else if (
      tip?.kind === "sampled" &&
      typeof tip.sampleId === "string" &&
      tip.sampleId.length > 0
    ) {
      nextSettings.tip = { kind: "sampled", sampleId: tip.sampleId };
    }
  }

  return nextSettings;
};

/** Next brush size one step up or down, snapped to that tier's step. */
export const getSteppedBrushSize = (size: number, direction: 1 | -1) => {
  const tierSize = direction > 0 ? size : size - 1e-6;
  const step =
    BRUSH_SIZE_STEP_TIERS.find((tier) => tierSize < tier.below)?.step ?? 250;
  const next =
    direction > 0
      ? Math.floor(size / step) * step + step
      : Math.ceil(size / step) * step - step;

  return clamp(next, BRUSH_SIZE_RANGE.min, BRUSH_SIZE_RANGE.max);
};
