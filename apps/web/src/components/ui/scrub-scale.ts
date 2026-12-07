// How a scrub slider maps values onto its track. `log` gives each doubling
// the same track distance, so a 1–5000 range stays precise for small values.
export type ScrubScale = "linear" | "log";

export const getScrubRatio = (
  value: number,
  min: number,
  max: number,
  scale: ScrubScale = "linear"
) => {
  if (!(Number.isFinite(min) && Number.isFinite(max)) || max === min) {
    return 0.5;
  }

  const ratio = usesLogScale(scale, min)
    ? Math.log(Math.max(value, min) / min) / Math.log(max / min)
    : (value - min) / (max - min);

  return clamp(ratio, 0, 1);
};

export const getScrubValueAtRatio = (
  ratio: number,
  min: number,
  max: number,
  scale: ScrubScale = "linear"
) => {
  const clampedRatio = clamp(ratio, 0, 1);

  return usesLogScale(scale, min)
    ? min * (max / min) ** clampedRatio
    : min + clampedRatio * (max - min);
};

const usesLogScale = (scale: ScrubScale, min: number) => {
  return scale === "log" && min > 0;
};

const clamp = (value: number, min: number, max: number) => {
  return Math.min(Math.max(value, min), max);
};
