import type { Editor } from "@punchpress/engine";
import type {
  PerformanceBenchmarkContext,
  PerformanceBenchmarkDefinition,
  PerformanceBenchmarkOptions,
  ResolvedPerformanceBenchmarkOptions,
} from "./performance-benchmark-types";
import {
  attachFlameSpansToFrames,
  getErrorMessage,
  getPerfNow,
  toSampleSummary,
  toSpanSummary,
  toSummary,
} from "./performance-metrics";
import type {
  ActiveBenchmarkCollection,
  PerformanceBenchmarkResult,
  PerformanceNodeStats,
  PerformanceState,
} from "./performance-types";

export const createBenchmarkCollection = (
  benchmark: PerformanceBenchmarkDefinition,
  options: ResolvedPerformanceBenchmarkOptions
): ActiveBenchmarkCollection => ({
  benchmark,
  counters: {},
  flameSpans: [],
  frames: [],
  metricSamples: new Map(),
  options,
  spanSamples: new Map(),
  startedAtIso: new Date().toISOString(),
  startedAtMs: getPerfNow(),
});

export const finalizeBenchmarkCollection = (
  collection: ActiveBenchmarkCollection,
  nodeStats: PerformanceNodeStats,
  error: unknown = null
): PerformanceBenchmarkResult => {
  const frames = attachFlameSpansToFrames(
    collection.frames,
    collection.flameSpans
  );

  return {
    benchmarkId: collection.benchmark.id,
    counters: collection.counters,
    description: collection.benchmark.description,
    durationMs: Math.max(0, getPerfNow() - collection.startedAtMs),
    endedAt: new Date().toISOString(),
    error: error ? getErrorMessage(error) : null,
    flameSpans: collection.flameSpans,
    frames,
    label: collection.benchmark.label,
    metrics: toSampleSummary(collection.metricSamples),
    nodeStats,
    options: collection.options,
    spans: toSpanSummary(collection.spanSamples),
    startedAt: collection.startedAtIso,
    summary: toSummary(frames),
  };
};

export interface BenchmarkExecutionHost {
  beginCollection: (
    benchmark: PerformanceBenchmarkDefinition,
    options: ResolvedPerformanceBenchmarkOptions
  ) => void;
  finishCollection: (error?: unknown) => PerformanceBenchmarkResult | null;
  flushHudSnapshot: () => void;
  flushStateSnapshot: () => void;
  getState: () => PerformanceState;
  notify: () => void;
  recordMetric: (label: string, value: number) => void;
  setState: (state: PerformanceState) => void;
  startBenchmarkTimer: () => void;
  stopBenchmarkTimer: () => void;
  syncRuntimeActivity: () => void;
  waitForFrame: () => Promise<number>;
  waitForFrames: (count?: number) => Promise<void>;
}

export const executePerformanceBenchmark = async (
  host: BenchmarkExecutionHost,
  editor: Editor,
  benchmark: PerformanceBenchmarkDefinition,
  options: PerformanceBenchmarkOptions = {}
) => {
  const currentState = host.getState();
  if (currentState.benchmarkStatus === "running") {
    return currentState.lastResult;
  }

  const resolvedOptions: ResolvedPerformanceBenchmarkOptions = {
    ...benchmark.defaultOptions,
    ...options,
  };
  const context: PerformanceBenchmarkContext = {
    editor,
    options: resolvedOptions,
    recordMetric: host.recordMetric,
    waitForFrame: host.waitForFrame,
    waitForFrames: host.waitForFrames,
  };

  host.setState({
    ...host.getState(),
    benchmarkElapsedMs: 0,
    benchmarkMessage: `Running ${benchmark.label}...`,
    benchmarkRange: {
      endMs: null,
      label: benchmark.label,
      startMs: getPerfNow(),
    },
    benchmarkStatus: "running",
  });
  host.notify();
  host.syncRuntimeActivity();
  host.flushStateSnapshot();
  host.flushHudSnapshot();
  host.startBenchmarkTimer();

  try {
    await benchmark.setup?.(context);
    await host.waitForFrames(resolvedOptions.warmupFrames);
    host.beginCollection(benchmark, resolvedOptions);
    await benchmark.run(context);
    await host.waitForFrames(2);

    const result = host.finishCollection();
    const completedAtMs = getPerfNow();
    const stateBeforeComplete = host.getState();

    host.setState({
      ...stateBeforeComplete,
      benchmarkElapsedMs: 0,
      benchmarkMessage: `Completed ${benchmark.label}.`,
      benchmarkRange: stateBeforeComplete.benchmarkRange
        ? {
            ...stateBeforeComplete.benchmarkRange,
            endMs: completedAtMs,
          }
        : null,
      benchmarkStatus: "complete",
      lastResult: result,
    });
    host.notify();

    return result;
  } catch (error) {
    const result = host.finishCollection(error);
    const completedAtMs = getPerfNow();
    const stateBeforeError = host.getState();

    host.setState({
      ...stateBeforeError,
      benchmarkElapsedMs: 0,
      benchmarkMessage: getErrorMessage(error),
      benchmarkRange: stateBeforeError.benchmarkRange
        ? {
            ...stateBeforeError.benchmarkRange,
            endMs: completedAtMs,
          }
        : null,
      benchmarkStatus: "error",
      lastResult: result,
    });
    host.notify();

    return result;
  } finally {
    host.stopBenchmarkTimer();
    if (benchmark.usesScratchDocument !== false) {
      editor.document.new();
      await host.waitForFrames(1);
    }
    host.flushStateSnapshot();
    host.flushHudSnapshot();
    host.syncRuntimeActivity();
  }
};
