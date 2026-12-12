import type {
  PerformanceBenchmarkResult,
  PerformanceFrameSample,
} from "../../performance/performance-controller";

export const CHART_HEIGHT = 76;
export const CHART_SCROLL_HEIGHT = 80;
export const CHART_TOP_INSET = 8;
export const MINIMAP_HEIGHT = 28;
export const FRAME_SLOT_WIDTH = 11;
export const FRAME_BAR_WIDTH = 9;
export const SLOW_FRAME_THRESHOLD_MS = 16.7;

const MIN_CHART_MAX_MS = 75;
const CHART_HEADROOM = 1.25;

export interface ScrollIndicatorState {
  leftPercent: number;
  visible: boolean;
  widthPercent: number;
}

export interface FrameTooltipState {
  durationMs: number;
  label: string;
}

export const formatFrameMs = (value: number) => `${value.toFixed(1)}ms`;

export const getFrameTimingColor = (ms: number) => {
  if (ms <= 8.3) {
    return "#10b981";
  }

  if (ms <= 16.7) {
    return "#f59e0b";
  }

  return "#ef4444";
};

export const getChartMaxMs = (frames: PerformanceFrameSample[]) => {
  const durations = frames
    .map((frame) => frame.durationMs)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((left, right) => left - right);

  if (durations.length === 0) {
    return MIN_CHART_MAX_MS;
  }

  const p95Index = Math.min(
    durations.length - 1,
    Math.floor((durations.length - 1) * 0.95)
  );

  return Math.max(
    MIN_CHART_MAX_MS,
    SLOW_FRAME_THRESHOLD_MS,
    (durations[p95Index] || 0) * CHART_HEADROOM
  );
};

export const getFrameBarHeight = (durationMs: number, chartMaxMs: number) => {
  return Math.max(
    2,
    Math.min(1, durationMs / chartMaxMs) * (CHART_HEIGHT - CHART_TOP_INSET)
  );
};

export const getFrameOpacity = ({
  isSelected,
  isSlow,
}: {
  isSelected: boolean;
  isSlow: boolean;
}) => {
  if (isSelected) {
    return 1;
  }

  return isSlow ? 0.55 : 0.75;
};

export const getThumbLeftPercent = (scrollIndicator: ScrollIndicatorState) => {
  return (
    (scrollIndicator.leftPercent / 100) * (100 - scrollIndicator.widthPercent)
  );
};

export const getInitialPerformanceFrame = (
  result: PerformanceBenchmarkResult | null
) => {
  if (!result) {
    return null;
  }

  return (
    [...result.frames]
      .filter((frame) => frame.spans?.length)
      .sort((left, right) => right.durationMs - left.durationMs)[0] ||
    result.frames.at(-1) ||
    null
  );
};

export const positionFloatingTooltip = (
  tooltip: HTMLDivElement | null,
  clientX: number,
  clientY: number
) => {
  if (!tooltip) {
    return;
  }

  const offset = 12;
  const bounds = tooltip.getBoundingClientRect();
  let left = clientX + offset;
  let top = clientY + offset;

  if (left + bounds.width > window.innerWidth - 8) {
    left = clientX - bounds.width - offset;
  }

  if (top + bounds.height > window.innerHeight - 8) {
    top = clientY - bounds.height - offset;
  }

  tooltip.style.transform = `translate3d(${Math.max(8, left)}px, ${Math.max(8, top)}px, 0)`;
};
