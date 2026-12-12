export type SliderValue = number | [number, number];
export type ValuePosition = "bottom" | "left" | "right" | "tooltip" | "top";

const MAX_VISIBLE_STEPS = 48;

export const toArrayValue = (value: SliderValue) =>
  Array.isArray(value) ? value : [value];

export const normalizeSliderValue = (values: number[]): SliderValue =>
  values.length > 1 ? [values[0] ?? 0, values[1] ?? 0] : (values[0] ?? 0);

export const getPercent = (value: number, min: number, max: number) => {
  if (max === min) {
    return 0;
  }

  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
};

export const getSteps = (min: number, max: number, step: number) => {
  if (!(Number.isFinite(min) && Number.isFinite(max) && step > 0)) {
    return [];
  }

  const count = Math.round((max - min) / step) + 1;
  if (count < 2 || count > MAX_VISIBLE_STEPS) {
    return [];
  }

  return Array.from({ length: count }, (_, index) =>
    getPercent(min + index * step, min, max)
  );
};
