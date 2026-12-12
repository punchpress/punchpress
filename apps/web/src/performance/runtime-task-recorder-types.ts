export type AnyTaskCallback = (...args: never[]) => unknown;

export type RuntimeTaskScheduler =
  | "animation-frame"
  | "idle-callback"
  | "interval"
  | "timeout";

export interface RuntimeTaskRun {
  cadenceMs?: number;
  delayMs?: number;
  durationMs: number;
  endedAt: number;
  id: string;
  isRecurring: boolean;
  label: string;
  scheduler: RuntimeTaskScheduler;
  source?: string;
  startedAt: number;
}

export interface RuntimeTaskHotspot {
  averageDurationMs: number;
  averageGapMs?: number;
  isRecurring: boolean;
  label: string;
  maxDurationMs: number;
  runCount: number;
  scheduler: RuntimeTaskScheduler;
  source?: string;
  totalDurationMs: number;
}

export interface RuntimeTaskMeta {
  delayMs?: number;
  id: string;
  ignore: boolean;
  isRecurring: boolean;
  label: string;
  scheduler: RuntimeTaskScheduler;
  source?: string;
}

export interface RuntimeTaskAggregate {
  cadenceTotalMs: number;
  gapCount: number;
  isRecurring: boolean;
  label: string;
  lastStartedAt?: number;
  maxDurationMs: number;
  runCount: number;
  scheduler: RuntimeTaskScheduler;
  source?: string;
  totalDurationMs: number;
}

export type BrowserRuntime = Window &
  typeof globalThis & {
    requestIdleCallback?: (
      callback: IdleRequestCallback,
      options?: IdleRequestOptions
    ) => number;
    cancelIdleCallback?: (id: number) => void;
  };
