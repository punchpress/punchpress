import type {
  PerformanceFlameSpan,
  PerformanceFrameSample,
  PerformanceHudSnapshot,
  PerformanceSampleSummary,
  PerformanceState,
  PerformanceSummary,
} from "./performance-types";

export const SLOW_FRAME_THRESHOLD_MS = 16.7;
export const MIN_RETAINED_FLAME_SPAN_MS = 0.05;

export const getPerfNow = () => {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }

  return Date.now();
};

export const toSummary = (
  frames: PerformanceFrameSample[]
): PerformanceSummary => {
  if (frames.length === 0) {
    return {
      averageFrameMs: 0,
      fps: 0,
      maxFrameMs: 0,
      p50FrameMs: 0,
      p95FrameMs: 0,
      slowFrameCount: 0,
    };
  }

  const durations = frames
    .map((frame) => frame.durationMs)
    .sort((left, right) => left - right);
  const totalFrameMs = durations.reduce((sum, duration) => sum + duration, 0);
  const averageFrameMs = totalFrameMs / durations.length;

  return {
    averageFrameMs,
    fps: averageFrameMs > 0 ? 1000 / averageFrameMs : 0,
    maxFrameMs: durations.at(-1) || 0,
    p50FrameMs: getPercentile(durations, 0.5),
    p95FrameMs: getPercentile(durations, 0.95),
    slowFrameCount: durations.filter(
      (duration) => duration > SLOW_FRAME_THRESHOLD_MS
    ).length,
  };
};

export const createEmptyHudSnapshot = (): PerformanceHudSnapshot => ({
  benchmarkElapsedMs: 0,
  benchmarkRange: null,
  isBenchmarkRunning: false,
  lastSlowFrame: null,
  liveSeconds: [],
  liveSummary: toSummary([]),
  nodeStats: {
    selectedNodeCount: 0,
    totalNodeCount: 0,
    visibleTextNodeCount: 0,
  },
});

export const createInitialPerformanceState = (): PerformanceState => ({
  benchmarkElapsedMs: 0,
  benchmarkMessage: null,
  benchmarkRange: null,
  benchmarkStatus: "idle",
  hudOpen: false,
  lastResult: null,
  liveSeconds: [],
  liveSummary: toSummary([]),
  nodeStats: {
    selectedNodeCount: 0,
    totalNodeCount: 0,
    visibleTextNodeCount: 0,
  },
  recentSlowFrames: [],
  recentTaskHotspots: [],
  selectedBenchmarkId: null,
});

export const mergeFrameBuckets = (
  target: Record<string, number>,
  nextBuckets: Record<string, number>
) => {
  for (const [label, duration] of Object.entries(nextBuckets)) {
    target[label] = (target[label] || 0) + duration;
  }
};

export const readStringMetadata = (value: unknown) => {
  return typeof value === "string" ? value : undefined;
};

export const readNumberMetadata = (value: unknown) => {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
};

export const toTimelineAttribution = (entry: PerformanceEntry) => {
  if (!("attribution" in entry && Array.isArray(entry.attribution))) {
    return [];
  }

  return entry.attribution.map((item) => ({
    containerId:
      "containerId" in item ? readStringMetadata(item.containerId) : undefined,
    containerName:
      "containerName" in item
        ? readStringMetadata(item.containerName)
        : undefined,
    containerSrc:
      "containerSrc" in item
        ? readStringMetadata(item.containerSrc)
        : undefined,
    containerType:
      "containerType" in item
        ? readStringMetadata(item.containerType)
        : undefined,
  }));
};

export const toTimelineScripts = (entry: PerformanceEntry) => {
  if (!("scripts" in entry && Array.isArray(entry.scripts))) {
    return [];
  }

  return entry.scripts.map((script) => ({
    durationMs:
      "duration" in script ? readNumberMetadata(script.duration) : undefined,
    forcedStyleAndLayoutDurationMs:
      "forcedStyleAndLayoutDuration" in script
        ? readNumberMetadata(script.forcedStyleAndLayoutDuration)
        : undefined,
    invoker:
      "invoker" in script ? readStringMetadata(script.invoker) : undefined,
    invokerType:
      "invokerType" in script
        ? readStringMetadata(script.invokerType)
        : undefined,
    pauseDurationMs:
      "pauseDuration" in script
        ? readNumberMetadata(script.pauseDuration)
        : undefined,
    sourceCharPosition:
      "sourceCharPosition" in script
        ? readNumberMetadata(script.sourceCharPosition)
        : undefined,
    sourceFunctionName:
      "sourceFunctionName" in script
        ? readStringMetadata(script.sourceFunctionName)
        : undefined,
    sourceURL:
      "sourceURL" in script ? readStringMetadata(script.sourceURL) : undefined,
  }));
};

const getPercentile = (sortedValues: number[], percentile: number) => {
  const index = Math.min(
    sortedValues.length - 1,
    Math.floor((sortedValues.length - 1) * percentile)
  );

  return sortedValues[index] || 0;
};

export const toSpanSummary = (samples: Map<string, number[]>) => {
  return [...samples.entries()]
    .map(([label, durations]) => {
      const sortedDurations = [...durations].sort(
        (left, right) => left - right
      );

      return {
        count: sortedDurations.length,
        label,
        maxMs: sortedDurations.at(-1) || 0,
        p50Ms: getPercentile(sortedDurations, 0.5),
        p95Ms: getPercentile(sortedDurations, 0.95),
        totalMs: sortedDurations.reduce((sum, duration) => sum + duration, 0),
      };
    })
    .sort((left, right) => right.totalMs - left.totalMs);
};

export const toSampleSummary = (
  samples: Map<string, number[]>
): PerformanceSampleSummary[] => {
  return [...samples.entries()].map(([label, values]) => {
    const sortedValues = [...values].sort((left, right) => left - right);

    return {
      count: sortedValues.length,
      label,
      max: sortedValues.at(-1) || 0,
      p50: getPercentile(sortedValues, 0.5),
      p95: getPercentile(sortedValues, 0.95),
    };
  });
};

const getFrameOverlappingSpans = (
  frame: PerformanceFrameSample,
  spans: PerformanceFlameSpan[]
) => {
  const frameStartMs = frame.timestamp - frame.durationMs;

  return spans
    .map((span) => {
      const startMs = Math.max(span.startMs, frameStartMs);
      const endMs = Math.min(span.endMs, frame.timestamp);
      const durationMs = Math.max(0, endMs - startMs);

      if (durationMs < MIN_RETAINED_FLAME_SPAN_MS) {
        return null;
      }

      return {
        ...span,
        durationMs,
        endMs,
        frameId: frame.id,
        startMs,
      };
    })
    .filter((span): span is NonNullable<typeof span> => Boolean(span));
};

export const attachFlameSpansToFrames = (
  frames: PerformanceFrameSample[],
  spans: PerformanceFlameSpan[]
) => {
  const toBaseFrame = (frame: PerformanceFrameSample) => ({
    buckets: frame.buckets,
    counters: frame.counters,
    durationMs: frame.durationMs,
    id: frame.id,
    timestamp: frame.timestamp,
  });

  if (spans.length === 0) {
    return frames.map(toBaseFrame);
  }

  return frames.map((frame) => {
    const nextFrame = toBaseFrame(frame);
    const frameSpans = getFrameOverlappingSpans(nextFrame, spans);

    return frameSpans.length > 0
      ? {
          ...nextFrame,
          spans: frameSpans,
        }
      : nextFrame;
  });
};

export const getErrorMessage = (error: unknown) => {
  return error instanceof Error ? error.message : "Unknown benchmark error.";
};
