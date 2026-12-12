import { parseColor, STROKE_ALIGN_VALUES } from "@punchpress/punch-schema";
import type { FillLayer, Paint, StrokeLayer } from "./appearance-types";
import { normalizeLinearGradient } from "./paint";

export type AppearanceList = "fills" | "strokes";

export type LayerPatch = Partial<Omit<StrokeLayer, "id" | "paint">> & {
  color?: string;
  paint?: Paint;
};

const MAX_STROKE_WIDTH = 1000;

export const applyLayerPatch = (
  list: AppearanceList,
  layer: FillLayer | StrokeLayer,
  { color, paint, ...patch }: LayerPatch
) => {
  const next = { ...layer } as FillLayer & Partial<StrokeLayer>;

  if (paint !== undefined) {
    const normalized = normalizePaint(paint);

    if (!normalized) {
      return null;
    }

    next.paint = normalized;
  }

  if (color !== undefined) {
    const parsed = parseColor(color);

    if (!parsed || next.paint.kind !== "solid") {
      return null;
    }

    next.paint = { color: parsed.color, kind: "solid" };
  }

  if (typeof patch.enabled === "boolean") {
    next.enabled = patch.enabled;
  }

  if (isFiniteNumber(patch.opacity)) {
    next.opacity = clampUnitOpacity(patch.opacity, 0, 1);
  }

  if (list === "strokes") {
    if (isFiniteNumber(patch.width)) {
      next.width = clampUnitOpacity(patch.width, 0, MAX_STROKE_WIDTH);
    }

    if (isFiniteNumber(patch.miterLimit)) {
      next.miterLimit = Math.max(1, patch.miterLimit);
    }

    if (patch.align && STROKE_ALIGN_VALUES.includes(patch.align)) {
      next.align = patch.align;
    }

    if (patch.cap) {
      next.cap = patch.cap;
    }

    if (patch.join) {
      next.join = patch.join;
    }
  }

  return next;
};

const normalizePaint = (paint: Paint): Paint | null => {
  if (paint?.kind === "linear-gradient") {
    return normalizeLinearGradient(paint);
  }

  const color = paint?.kind === "solid" ? parseColor(paint.color)?.color : null;

  return color ? { color, kind: "solid" } : null;
};

export const isAppearanceLayerIndex = (value: number, length: number) => {
  return Number.isInteger(value) && value >= 0 && value < length;
};

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === "number" && Number.isFinite(value);
};

export const clampUnitOpacity = (value: number, min: number, max: number) => {
  return Math.min(max, Math.max(min, value));
};
