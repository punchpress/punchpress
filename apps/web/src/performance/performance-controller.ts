import type { Editor, PerfSpanSample } from "@punchpress/engine";
import {
  createBenchmarkCollection,
  executePerformanceBenchmark,
  finalizeBenchmarkCollection,
} from "./performance-benchmark-runner";
import type {
  PerformanceBenchmarkDefinition,
  PerformanceBenchmarkOptions,
  ResolvedPerformanceBenchmarkOptions,
} from "./performance-benchmark-types";
import { LivePerformanceStore } from "./performance-live-store";
import {
  createEmptyHudSnapshot,
  createInitialPerformanceState,
} from "./performance-metrics";
import {
  PerformancePublishScheduler,
  waitForAnimationFrame,
  waitForAnimationFrames,
} from "./performance-publish-scheduler";
import { PerformanceRuntimeLoop } from "./performance-runtime-loop";
import type {
  ActiveBenchmarkCollection,
  PerformanceHudSnapshot,
  PerformanceNodeStats,
  PerformanceState,
} from "./performance-types";

export type {
  PerformanceBenchmarkResult,
  PerformanceFlameSpan,
  PerformanceFrameSample,
  PerformanceHudSnapshot,
  PerformanceNodeStats,
  PerformanceSampleSummary,
  PerformanceSecondBucket,
  PerformanceState,
  PerformanceSummary,
} from "./performance-types";

export class PerformanceController {
  activeCollection: ActiveBenchmarkCollection | null = null;
  readonly liveStore = new LivePerformanceStore();
  readonly scheduler = new PerformancePublishScheduler();
  hudListeners = new Set<() => void>();
  hudSnapshot: PerformanceHudSnapshot = createEmptyHudSnapshot();
  listeners = new Set<() => void>();
  state: PerformanceState = createInitialPerformanceState();
  readonly runtimeLoop: PerformanceRuntimeLoop;

  constructor() {
    this.runtimeLoop = new PerformanceRuntimeLoop({
      getActiveCollection: () => this.activeCollection,
      isBenchmarkRunning: () => this.state.benchmarkStatus === "running",
      liveStore: this.liveStore,
      notify: this.notify,
      scheduleHudPublish: this.scheduleHudPublish,
      scheduleStatePublish: this.scheduleStatePublish,
      scheduler: this.scheduler,
    });
  }

  get previousTimestamp() {
    return this.runtimeLoop.previousTimestamp;
  }

  set previousTimestamp(value: number) {
    this.runtimeLoop.previousTimestamp = value;
  }

  get retainFlameSpans() {
    return this.runtimeLoop.retainFlameSpans;
  }

  set retainFlameSpans(value: boolean) {
    this.runtimeLoop.retainFlameSpans = value;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  subscribeHud = (listener: () => void) => {
    this.hudListeners.add(listener);
    return () => {
      this.hudListeners.delete(listener);
    };
  };

  getSnapshot = () => this.state;
  getHudSnapshot = () => this.hudSnapshot;

  notify = () => {
    for (const listener of this.listeners) {
      listener();
    }
  };

  notifyHud = () => {
    for (const listener of this.hudListeners) {
      listener();
    }
  };

  setHudOpen = (hudOpen: boolean) => {
    if (this.state.hudOpen === hudOpen) {
      return;
    }

    this.state = { ...this.state, hudOpen };
    this.notify();

    if (hudOpen) {
      this.flushHudSnapshot();
      return;
    }

    this.scheduler.clearHudPublish();
  };

  toggleHud = () => {
    this.setHudOpen(!this.state.hudOpen);
  };

  isRuntimeActive = () => this.runtimeLoop.runtimeActive;
  retainLiveCapture = () => this.runtimeLoop.retainLiveCapture();

  setSelectedBenchmarkId = (selectedBenchmarkId: string) => {
    if (this.state.selectedBenchmarkId === selectedBenchmarkId) {
      return;
    }

    this.state = { ...this.state, selectedBenchmarkId };
    this.notify();
  };

  setNodeStats = (nodeStats: PerformanceNodeStats) => {
    const previous = this.state.nodeStats;
    if (
      previous.totalNodeCount === nodeStats.totalNodeCount &&
      previous.visibleTextNodeCount === nodeStats.visibleTextNodeCount &&
      previous.selectedNodeCount === nodeStats.selectedNodeCount
    ) {
      return;
    }

    this.state = { ...this.state, nodeStats };
    this.scheduleStatePublish();
    this.scheduleHudPublish();
  };

  getLiveFramesSnapshot = () => this.liveStore.getLiveFramesSnapshot();
  getLiveSummarySnapshot = () => this.liveStore.getLiveSummarySnapshot();
  getLiveSecondBucketsSnapshot = () =>
    this.liveStore.getLiveSecondBucketsSnapshot();
  getRecentSlowFramesSnapshot = () =>
    this.liveStore.getRecentSlowFramesSnapshot();

  flushHudSnapshot = () => {
    this.scheduler.clearHudPublish();
    const recentSlowFrames = this.liveStore.getRecentSlowFramesSnapshot();
    this.hudSnapshot = {
      benchmarkElapsedMs: this.state.benchmarkElapsedMs,
      benchmarkRange: this.state.benchmarkRange,
      isBenchmarkRunning: this.state.benchmarkStatus === "running",
      lastSlowFrame: recentSlowFrames.at(-1) || null,
      liveSeconds: this.liveStore.getLiveSecondBucketsSnapshot(),
      liveSummary: this.liveStore.getLiveSummarySnapshot(),
      nodeStats: this.state.nodeStats,
    };
    this.notifyHud();
  };

  flushStateSnapshot = () => {
    this.scheduler.clearStatePublish();
    this.state = {
      ...this.state,
      liveSeconds: this.liveStore.getLiveSecondBucketsSnapshot(),
      liveSummary: this.liveStore.getLiveSummarySnapshot(),
      recentSlowFrames: this.liveStore.getRecentSlowFramesSnapshot(),
      recentTaskHotspots: this.liveStore.getTopTaskHotspots(),
    };
    this.notify();
  };

  scheduleHudPublish = (options?: { immediate?: boolean }) => {
    this.scheduler.scheduleHudPublish(
      this.state.hudOpen,
      this.flushHudSnapshot,
      options
    );
  };

  scheduleStatePublish = () => {
    this.scheduler.scheduleStatePublish(this.flushStateSnapshot);
  };

  recordDuration = (label: string, durationMs: number) => {
    this.runtimeLoop.recordDuration(label, durationMs);
  };

  recordSpan = (span: PerfSpanSample) => {
    this.runtimeLoop.recordSpan(span);
  };

  recordMetric = (label: string, value: number) => {
    if (!this.activeCollection) {
      return;
    }

    const values = this.activeCollection.metricSamples.get(label) || [];
    values.push(value);
    this.activeCollection.metricSamples.set(label, values);
  };

  incrementCounter = (name: string, amount = 1) => {
    this.runtimeLoop.incrementCounter(name, amount);
  };

  waitForFrame = waitForAnimationFrame;
  waitForFrames = waitForAnimationFrames;

  beginCollection = (
    benchmark: PerformanceBenchmarkDefinition,
    options: ResolvedPerformanceBenchmarkOptions
  ) => {
    this.activeCollection = createBenchmarkCollection(benchmark, options);
  };

  finishCollection = (error: unknown = null) => {
    if (!this.activeCollection) {
      return null;
    }

    const collection = this.activeCollection;
    this.activeCollection = null;
    return finalizeBenchmarkCollection(collection, this.state.nodeStats, error);
  };

  runBenchmark = (
    editor: Editor,
    benchmark: PerformanceBenchmarkDefinition,
    options: PerformanceBenchmarkOptions = {}
  ) => {
    return executePerformanceBenchmark(
      {
        beginCollection: this.beginCollection,
        finishCollection: this.finishCollection,
        flushHudSnapshot: this.flushHudSnapshot,
        flushStateSnapshot: this.flushStateSnapshot,
        getState: () => this.state,
        notify: this.notify,
        recordMetric: this.recordMetric,
        setState: (state) => {
          this.state = state;
        },
        startBenchmarkTimer: () => {
          this.scheduler.startBenchmarkTimer((benchmarkElapsedMs) => {
            this.state = { ...this.state, benchmarkElapsedMs };
            this.notify();
          });
        },
        stopBenchmarkTimer: this.scheduler.stopBenchmarkTimer,
        syncRuntimeActivity: this.syncRuntimeActivity,
        waitForFrame: this.waitForFrame,
        waitForFrames: this.waitForFrames,
      },
      editor,
      benchmark,
      options
    );
  };

  handleAnimationFrame = (timestamp: number) => {
    this.runtimeLoop.handleAnimationFrame(timestamp);
  };

  start = () => this.runtimeLoop.start();
  syncRuntimeActivity = () => this.runtimeLoop.syncRuntimeActivity();
  stop = () => this.runtimeLoop.stop();

  dispose = () => {
    this.liveStore.clear();
    this.hudSnapshot = createEmptyHudSnapshot();
    this.runtimeLoop.dispose();
  };
}
