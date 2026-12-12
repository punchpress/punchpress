import { clamp } from "@punchpress/engine";
import { getScrubRatio, type ScrubScale } from "./scrub-scale";

export const SCRUB_PERCENT_PADDING = 4;
export const SCRUB_PERCENT_SPAN = 100 - SCRUB_PERCENT_PADDING * 2;

export const getKeyboardDelta = (
  key: string,
  step: number,
  shiftKey: boolean
) => {
  const multiplier = shiftKey ? 10 : 1;

  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return -step * multiplier;
    case "ArrowRight":
    case "ArrowUp":
      return step * multiplier;
    case "PageDown":
      return -step * 10;
    case "PageUp":
      return step * 10;
    default:
      return null;
  }
};

const getStepPrecision = (step: number) => {
  const normalizedStep = step.toString().toLowerCase();

  if (normalizedStep.includes("e-")) {
    const [, exponent = "0"] = normalizedStep.split("e-");
    return Number.parseInt(exponent, 10);
  }

  const [, decimals = ""] = normalizedStep.split(".");
  return decimals.length;
};

export const normalizeValue = (
  value: number,
  min: number,
  max: number,
  step: number,
  clampToBounds = true
) => {
  const stepBase = Number.isFinite(min) ? min : 0;
  const stepPrecision = getStepPrecision(step);
  const steppedValue =
    step > 0 ? Math.round((value - stepBase) / step) * step + stepBase : value;
  const roundedValue =
    stepPrecision > 0
      ? Number.parseFloat(steppedValue.toFixed(stepPrecision))
      : Math.round(steppedValue);

  if (clampToBounds && (Number.isFinite(min) || Number.isFinite(max))) {
    return clamp(roundedValue, min, max);
  }

  return roundedValue;
};

export const getDragValuePerPixel = (
  min: number,
  max: number,
  step: number,
  pixelsPerStep: number,
  containerWidth?: number
) => {
  if (
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    max > min &&
    typeof containerWidth === "number" &&
    containerWidth > 0
  ) {
    return (
      (max - min) / Math.max((containerWidth * SCRUB_PERCENT_SPAN) / 100, 1)
    );
  }

  return step / Math.max(pixelsPerStep, 1);
};

const easeOutQuart = (value: number) => 1 - (1 - value) ** 4;

const recoverFromUpperOverflow = (
  startValue: number,
  max: number,
  towardRangeDelta: number,
  overflowRecoveryValueSpan: number
) => {
  const overshoot = startValue - max;
  const recoverySpan = Math.max(overflowRecoveryValueSpan, 1);

  if (towardRangeDelta >= recoverySpan) {
    return max - (towardRangeDelta - recoverySpan);
  }

  const progress = towardRangeDelta / recoverySpan;
  return max + overshoot * (1 - easeOutQuart(progress));
};

const recoverFromLowerOverflow = (
  startValue: number,
  min: number,
  towardRangeDelta: number,
  overflowRecoveryValueSpan: number
) => {
  const overshoot = min - startValue;
  const recoverySpan = Math.max(overflowRecoveryValueSpan, 1);

  if (towardRangeDelta >= recoverySpan) {
    return min + (towardRangeDelta - recoverySpan);
  }

  const progress = towardRangeDelta / recoverySpan;
  return min - overshoot * (1 - easeOutQuart(progress));
};

const getScrubValue = (
  startValue: number,
  deltaValue: number,
  scrubMin: number,
  scrubMax: number,
  hardMin: number,
  hardMax: number,
  overflowRecoveryValueSpan: number
) => {
  if (startValue > scrubMax) {
    if (deltaValue >= 0) {
      return clamp(startValue + deltaValue, hardMin, hardMax);
    }

    return recoverFromUpperOverflow(
      startValue,
      scrubMax,
      -deltaValue,
      overflowRecoveryValueSpan
    );
  }

  if (startValue < scrubMin) {
    if (deltaValue <= 0) {
      return clamp(startValue + deltaValue, hardMin, hardMax);
    }

    return recoverFromLowerOverflow(
      startValue,
      scrubMin,
      deltaValue,
      overflowRecoveryValueSpan
    );
  }

  return clamp(startValue + deltaValue, hardMin, hardMax);
};

export const resolveScrubValue = (
  startValue: number,
  deltaValue: number,
  scrubMin: number,
  scrubMax: number,
  hardMin: number,
  hardMax: number,
  step: number,
  overflowRecoveryValueSpan: number
) => {
  const nextValue = getScrubValue(
    startValue,
    deltaValue,
    scrubMin,
    scrubMax,
    hardMin,
    hardMax,
    overflowRecoveryValueSpan
  );

  return normalizeValue(nextValue, hardMin, hardMax, step);
};

export const getScrubPercent = (
  value: number,
  min: number,
  max: number,
  scale: ScrubScale = "linear"
): string => {
  const hasFiniteRange = Number.isFinite(min) && Number.isFinite(max);
  if (!hasFiniteRange || max === min) {
    return "50%";
  }

  const ratio = getScrubRatio(value, min, max, scale);
  const percent = SCRUB_PERCENT_PADDING + ratio * SCRUB_PERCENT_SPAN;
  return `${percent}%`;
};
