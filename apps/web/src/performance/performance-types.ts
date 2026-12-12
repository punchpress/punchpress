import type { PerfSpanSample } from "@punchpress/engine";
import type {
  PerformanceBenchmarkDefinition,
  ResolvedPerformanceBenchmarkOptions,
} from "./performance-benchmark-types";
import type { RuntimeTaskHotspot } from "./runtime-task-recorder";
import type { SlowFrameDiagnostic } from "./slow-frame-diagnostics";

export type FrameBuckets = Record<string, number>;
export type FrameCounters = Record<string, number>;

declare global {
  interface Window {
    __PUNCHPRESS_ENABLE_FLAME_SPANS__?: boolean;
    __PUNCHPRESS_ENABLE_PERFORMANCE_API_MARKS__?: boolean;
  }
}

export interface PerformanceFlameSpan extends PerfSpanSample {
  frameId?: number;
}

export interface PerformanceFrameSample {
  buckets: FrameBuckets;
  counters: FrameCounters;
  durationMs: number;
  id: number;
  spans?: PerformanceFlameSpan[];
  timestamp: number;
}

export interface PerformanceSecondBucket {
  avgMs: number;
  frameCount: number;
  id: number;
  maxMs: number;
  mergedBuckets: Record<string, number>;
  slowCount: number;
  spans?: PerformanceFlameSpan[];
}

export interface PerformanceSummary {
  averageFrameMs: number;
  fps: number;
  maxFrameMs: number;
  p50FrameMs: number;
  p95FrameMs: number;
  slowFrameCount: number;
}

export interface PerformanceNodeStats {
  selectedNodeCount: number;
  totalNodeCount: number;
  visibleTextNodeCount: number;
}

export interface PerformanceSampleSummary {
  count: number;
  label: string;
  max: number;
  p50: number;
  p95: number;
}

export interface PerformanceBenchmarkResult {
  benchmarkId: string;
  counters: FrameCounters;
  description: string;
  durationMs: number;
  endedAt: string;
  error: string | null;
  flameSpans: PerformanceFlameSpan[];
  frames: PerformanceFrameSample[];
  label: string;
  metrics: PerformanceSampleSummary[];
  nodeStats: PerformanceNodeStats;
  options: ResolvedPerformanceBenchmarkOptions;
  spans: Array<{
    count: number;
    label: string;
    maxMs: number;
    p50Ms: number;
    p95Ms: number;
    totalMs: number;
  }>;
  startedAt: string;
  summary: PerformanceSummary;
}

export interface PerformanceState {
  benchmarkElapsedMs: number;
  benchmarkMessage: string | null;
  benchmarkRange: null | {
    endMs: number | null;
    label: string;
    startMs: number;
  };
  benchmarkStatus: "idle" | "running" | "complete" | "error";
  hudOpen: boolean;
  lastResult: PerformanceBenchmarkResult | null;
  liveSeconds: PerformanceSecondBucket[];
  liveSummary: PerformanceSummary;
  nodeStats: PerformanceNodeStats;
  recentSlowFrames: SlowFrameDiagnostic[];
  recentTaskHotspots: RuntimeTaskHotspot[];
  selectedBenchmarkId: string | null;
}

export interface PerformanceHudSnapshot {
  benchmarkElapsedMs: number;
  benchmarkRange: PerformanceState["benchmarkRange"];
  isBenchmarkRunning: boolean;
  lastSlowFrame: SlowFrameDiagnostic | null;
  liveSeconds: PerformanceSecondBucket[];
  liveSummary: PerformanceSummary;
  nodeStats: PerformanceNodeStats;
}

export interface ActiveBenchmarkCollection {
  benchmark: PerformanceBenchmarkDefinition;
  counters: FrameCounters;
  flameSpans: PerformanceFlameSpan[];
  frames: PerformanceFrameSample[];
  metricSamples: Map<string, number[]>;
  options: ResolvedPerformanceBenchmarkOptions;
  spanSamples: Map<string, number[]>;
  startedAtIso: string;
  startedAtMs: number;
}
