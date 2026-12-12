import { type PerfSpanSample, setPerfSink } from "@punchpress/engine";
import { PerformanceApiAdapter } from "./performance-api-adapter";
import type { LivePerformanceStore } from "./performance-live-store";
import { MIN_RETAINED_FLAME_SPAN_MS } from "./performance-metrics";
import type { PerformancePublishScheduler } from "./performance-publish-scheduler";
import type {
  ActiveBenchmarkCollection,
  PerformanceFrameSample,
} from "./performance-types";

const MAX_COLLECTION_FLAME_SPANS = 20_000;

export interface RuntimeLoopHost {
  getActiveCollection: () => ActiveBenchmarkCollection | null;
  isBenchmarkRunning: () => boolean;
  liveStore: LivePerformanceStore;
  notify: () => void;
  scheduleHudPublish: (options?: { immediate?: boolean }) => void;
  scheduleStatePublish: () => void;
  scheduler: PerformancePublishScheduler;
}

export class PerformanceRuntimeLoop {
  frameId = 0;
  liveCaptureRetainCount = 0;
  pendingBuckets = new Map<string, number>();
  pendingCounters = new Map<string, number>();
  pendingSpans: PerfSpanSample[] = [];
  previousTimestamp = 0;
  rafId = 0;
  runtimeActive = false;
  runtimeMirrorBrowserMarks = false;
  runtimeRetainFlameSpans = false;
  retainFlameSpans = false;
  performanceApiAdapter: PerformanceApiAdapter | null = null;
  private readonly host: RuntimeLoopHost;

  constructor(host: RuntimeLoopHost) {
    this.host = host;
  }

  retainLiveCapture = () => {
    this.liveCaptureRetainCount += 1;
    this.syncRuntimeActivity();
    let released = false;

    return () => {
      if (released) {
        return;
      }

      released = true;
      this.liveCaptureRetainCount = Math.max(
        0,
        this.liveCaptureRetainCount - 1
      );
      this.syncRuntimeActivity();
    };
  };

  recordDuration = (label: string, durationMs: number) => {
    if (!(durationMs > 0)) {
      return;
    }

    this.pendingBuckets.set(
      label,
      (this.pendingBuckets.get(label) || 0) + durationMs
    );

    const activeCollection = this.host.getActiveCollection();
    if (!activeCollection) {
      return;
    }

    const durations = activeCollection.spanSamples.get(label) || [];
    durations.push(durationMs);
    activeCollection.spanSamples.set(label, durations);
  };

  recordSpan = (span: PerfSpanSample) => {
    if (!(span.durationMs > 0)) {
      return;
    }

    this.recordDuration(span.label, span.durationMs);

    if (
      this.retainFlameSpans &&
      span.durationMs >= MIN_RETAINED_FLAME_SPAN_MS
    ) {
      this.pendingSpans.push(span);
    }
    this.performanceApiAdapter?.recordSpan(span);

    const activeCollection = this.host.getActiveCollection();
    if (
      activeCollection &&
      this.retainFlameSpans &&
      span.durationMs >= MIN_RETAINED_FLAME_SPAN_MS &&
      activeCollection.flameSpans.length < MAX_COLLECTION_FLAME_SPANS
    ) {
      activeCollection.flameSpans.push(span);
    }
  };

  incrementCounter = (name: string, amount = 1) => {
    this.pendingCounters.set(
      name,
      (this.pendingCounters.get(name) || 0) + amount
    );

    const activeCollection = this.host.getActiveCollection();
    if (activeCollection) {
      activeCollection.counters[name] =
        (activeCollection.counters[name] || 0) + amount;
    }
  };

  handleAnimationFrame = (timestamp: number) => {
    if (this.previousTimestamp > 0) {
      const frame: PerformanceFrameSample = {
        buckets: Object.fromEntries(this.pendingBuckets),
        counters: Object.fromEntries(this.pendingCounters),
        durationMs: Math.max(0, timestamp - this.previousTimestamp),
        id: this.frameId,
        timestamp,
      };

      if (this.pendingSpans.length > 0) {
        frame.spans = this.pendingSpans.map((span) => ({
          ...span,
          frameId: this.frameId,
        }));
      }

      this.frameId += 1;
      this.pendingBuckets.clear();
      this.pendingCounters.clear();
      this.pendingSpans = [];

      this.host.liveStore.appendFrame(frame, () => {
        this.host.scheduleHudPublish({ immediate: true });
        this.host.scheduleStatePublish();
      });

      const activeCollection = this.host.getActiveCollection();
      if (activeCollection) {
        activeCollection.frames.push(frame);
      }

      this.host.scheduleHudPublish();
      this.host.scheduleStatePublish();
    }

    this.previousTimestamp = timestamp;
    this.rafId = window.requestAnimationFrame(this.handleAnimationFrame);
  };

  start = () => {
    if (typeof window === "undefined" || this.rafId) {
      return;
    }

    this.host.liveStore.observeTimelineEntries();
    this.rafId = window.requestAnimationFrame(this.handleAnimationFrame);
  };

  syncRuntimeActivity = () => {
    const shouldBeActive =
      this.liveCaptureRetainCount > 0 || this.host.isBenchmarkRunning();
    const shouldMirrorBrowserMarks =
      typeof window !== "undefined" &&
      window.__PUNCHPRESS_ENABLE_PERFORMANCE_API_MARKS__ === true;
    const shouldRetainFlameSpans =
      this.host.isBenchmarkRunning() ||
      (typeof window !== "undefined" &&
        window.__PUNCHPRESS_ENABLE_FLAME_SPANS__ === true);

    if (
      shouldBeActive === this.runtimeActive &&
      shouldMirrorBrowserMarks === this.runtimeMirrorBrowserMarks &&
      shouldRetainFlameSpans === this.runtimeRetainFlameSpans
    ) {
      return;
    }

    this.runtimeActive = shouldBeActive;
    this.runtimeMirrorBrowserMarks = shouldMirrorBrowserMarks;
    this.runtimeRetainFlameSpans = shouldRetainFlameSpans;

    if (shouldBeActive) {
      this.retainFlameSpans = shouldRetainFlameSpans;
      this.performanceApiAdapter = shouldMirrorBrowserMarks
        ? new PerformanceApiAdapter()
        : null;
      setPerfSink({
        incrementCounter: this.incrementCounter,
        recordDuration: this.recordDuration,
        ...(shouldRetainFlameSpans || shouldMirrorBrowserMarks
          ? { recordSpan: this.recordSpan }
          : {}),
      });
      this.host.liveStore.installTaskRecorder();
      this.start();
      this.host.notify();
      return;
    }

    setPerfSink(null);
    this.runtimeMirrorBrowserMarks = false;
    this.runtimeRetainFlameSpans = false;
    this.retainFlameSpans = false;
    this.performanceApiAdapter = null;
    this.host.liveStore.uninstallTaskRecorder();
    this.stop();
    this.host.notify();
  };

  stop = () => {
    this.pendingBuckets.clear();
    this.pendingCounters.clear();
    this.pendingSpans = [];
    this.previousTimestamp = 0;

    if (typeof window === "undefined") {
      return;
    }

    this.host.scheduler.clearAll();
    this.host.liveStore.disconnectTimelineObserver();
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.rafId = 0;
  };

  dispose = () => {
    this.liveCaptureRetainCount = 0;
    this.runtimeActive = false;
    setPerfSink(null);
    this.stop();
  };
}
