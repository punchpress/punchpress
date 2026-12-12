import type { RefObject } from "react";
import type {
  PerformanceHudSnapshot,
  PerformanceSecondBucket,
} from "../../performance/performance-controller";
import {
  drawPerformanceHudChart,
  type HudChartSlot,
} from "./performance-hud-chart-canvas";

const LIVE_HUD_CHART_HEIGHT = 100;

const formatMs = (value: number) => `${value.toFixed(1)}ms`;

const getTimingColor = (ms: number) => {
  if (ms <= 8.3) {
    return "#10b981";
  }

  if (ms <= 16.7) {
    return "#f59e0b";
  }

  return "#ef4444";
};

export interface HudTextRefs {
  fpsRef: RefObject<HTMLSpanElement | null>;
  headlineRef: RefObject<HTMLSpanElement | null>;
  nodesRef: RefObject<HTMLSpanElement | null>;
  p50Ref: RefObject<HTMLSpanElement | null>;
  p95Ref: RefObject<HTMLSpanElement | null>;
  selectedNodesRef: RefObject<HTMLSpanElement | null>;
  slowRef: RefObject<HTMLSpanElement | null>;
  textNodesRef: RefObject<HTMLSpanElement | null>;
  thresholdLineRef: RefObject<HTMLDivElement | null>;
  topLabelRef: RefObject<HTMLSpanElement | null>;
}

export interface HudHoverRefs {
  highlightRef: RefObject<HTMLDivElement | null>;
  tooltipBucketsRef: RefObject<HTMLDivElement | null>;
  tooltipPrimaryRef: RefObject<HTMLDivElement | null>;
  tooltipRef: RefObject<HTMLDivElement | null>;
  tooltipSecondaryRef: RefObject<HTMLDivElement | null>;
}

const setText = (
  ref: RefObject<HTMLElement | null>,
  value: number | string,
  color?: string
) => {
  if (!ref.current) {
    return;
  }

  ref.current.textContent = `${value}`;

  if (color) {
    ref.current.style.color = color;
  }
};

export const updateLiveHudChart = ({
  canvas,
  chartContainer,
  snapshot,
  slotsRef,
  thresholdLineRef,
  topLabelRef,
}: {
  canvas: HTMLCanvasElement | null;
  chartContainer: HTMLDivElement | null;
  snapshot: PerformanceHudSnapshot;
  slotsRef: RefObject<HudChartSlot[]>;
  thresholdLineRef: RefObject<HTMLDivElement | null>;
  topLabelRef: RefObject<HTMLSpanElement | null>;
}) => {
  if (!(canvas && chartContainer)) {
    return;
  }

  const { chartMaxMs, slots, thresholdLineY } = drawPerformanceHudChart({
    canvas,
    height: LIVE_HUD_CHART_HEIGHT,
    snapshot,
    width: chartContainer.clientWidth,
  });

  slotsRef.current = slots;
  setText(topLabelRef, `${Math.round(chartMaxMs)}ms`);

  if (thresholdLineRef.current) {
    thresholdLineRef.current.style.bottom = `${thresholdLineY}px`;
  }
};

const formatBucketSummary = (second: PerformanceSecondBucket) => {
  return Object.entries(second.mergedBuckets)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([label, duration]) => `${label} ${duration.toFixed(1)}ms`)
    .join("\n");
};

export const updateLiveHudHoverTooltip = ({
  chartContainer,
  hoverRefs,
  slot,
}: {
  chartContainer: HTMLDivElement | null;
  hoverRefs: HudHoverRefs;
  slot: HudChartSlot | null;
}) => {
  if (!(
    chartContainer &&
    hoverRefs.highlightRef.current &&
    hoverRefs.tooltipRef.current
  )) {
    return;
  }

  if (!slot) {
    hoverRefs.highlightRef.current.hidden = true;
    hoverRefs.tooltipRef.current.hidden = true;
    return;
  }

  const highlight = hoverRefs.highlightRef.current;
  const tooltip = hoverRefs.tooltipRef.current;
  const tooltipWidth = 240;
  const preferredLeft = slot.x + slot.width / 2 - tooltipWidth / 2;
  const tooltipLeft = Math.max(
    8,
    Math.min(preferredLeft, chartContainer.clientWidth - tooltipWidth - 8)
  );

  highlight.hidden = false;
  highlight.style.left = `${slot.x - 1}px`;
  highlight.style.width = `${slot.width + 2}px`;

  tooltip.hidden = false;
  tooltip.style.left = `${tooltipLeft}px`;

  setText(
    hoverRefs.tooltipPrimaryRef,
    `${slot.second.frameCount} frames${
      slot.second.slowCount > 0 ? ` • ${slot.second.slowCount} slow` : ""
    }`
  );
  setText(
    hoverRefs.tooltipSecondaryRef,
    `${slot.second.avgMs.toFixed(1)}ms avg • ${slot.second.maxMs.toFixed(1)}ms max`
  );
  setText(hoverRefs.tooltipBucketsRef, formatBucketSummary(slot.second));
};

export const findHoveredLiveHudSlot = (
  slots: HudChartSlot[],
  offsetX: number
) => {
  return (
    slots.find((slot) => {
      return offsetX >= slot.x && offsetX <= slot.x + slot.width;
    }) || null
  );
};

export const updateLiveHudSummary = (
  refs: HudTextRefs,
  snapshot: PerformanceHudSnapshot
) => {
  setText(refs.fpsRef, Math.round(snapshot.liveSummary.fps));
  setText(
    refs.p50Ref,
    formatMs(snapshot.liveSummary.p50FrameMs),
    getTimingColor(snapshot.liveSummary.p50FrameMs)
  );
  setText(
    refs.p95Ref,
    formatMs(snapshot.liveSummary.p95FrameMs),
    getTimingColor(snapshot.liveSummary.p95FrameMs)
  );
  setText(refs.slowRef, snapshot.liveSummary.slowFrameCount);
  setText(
    refs.headlineRef,
    formatMs(snapshot.liveSummary.p95FrameMs),
    getTimingColor(snapshot.liveSummary.p95FrameMs)
  );
};

export const updateLiveHudNodeStats = (
  refs: HudTextRefs,
  snapshot: PerformanceHudSnapshot
) => {
  setText(refs.nodesRef, snapshot.nodeStats.totalNodeCount);
  setText(refs.textNodesRef, snapshot.nodeStats.visibleTextNodeCount);
  setText(refs.selectedNodesRef, snapshot.nodeStats.selectedNodeCount);
};
