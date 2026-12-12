import { LiveFrameBuffer } from "./live-frame-buffer";
import {
  getRuntimeTaskSummary,
  toTaskHotspots,
  toTaskLabel,
  toTaskSource,
} from "./runtime-task-analysis";
import type {
  AnyTaskCallback,
  BrowserRuntime,
  RuntimeTaskMeta,
  RuntimeTaskRun,
  RuntimeTaskScheduler,
} from "./runtime-task-recorder-types";

export { getRuntimeTaskSummary };
export type {
  RuntimeTaskHotspot,
  RuntimeTaskRun,
  RuntimeTaskScheduler,
} from "./runtime-task-recorder-types";

const MAX_TASK_RUNS = 240;
const MAX_TASK_HOTSPOTS = 8;
const PERFORMANCE_SOURCE_PATTERN =
  /\/src\/(?:performance|components\/performance)\//;
const PROFILER_CALLBACK_NAMES = new Set(["handleAnimationFrame"]);

const getNow = () => {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }

  return Date.now();
};

export class RuntimeTaskRecorder {
  private readonly recentRuns = new LiveFrameBuffer<RuntimeTaskRun>(
    MAX_TASK_RUNS
  );
  private isInstalled = false;
  private readonly originalFns = new Map<string, unknown>();
  private readonly runtime: BrowserRuntime;

  constructor(runtime?: BrowserRuntime) {
    this.runtime = runtime || (window as BrowserRuntime);
  }

  clear = () => {
    this.recentRuns.clear();
  };

  getRecentRuns = () => {
    return this.recentRuns.toArray();
  };

  getRecentRunsSince = (minimumStartedAt: number) => {
    return this.recentRuns
      .toArray()
      .filter((run) => run.startedAt >= minimumStartedAt);
  };

  getTopHotspots = (runs = this.getRecentRuns()) => {
    return toTaskHotspots(runs).slice(0, MAX_TASK_HOTSPOTS);
  };

  install = () => {
    if (this.isInstalled) {
      return;
    }

    this.patchTimer("setTimeout", "timeout", false);
    this.patchTimer("setInterval", "interval", true);
    this.patchAnimationFrame();
    this.patchIdleCallback();
    this.isInstalled = true;
  };

  uninstall = () => {
    if (!this.isInstalled) {
      return;
    }

    for (const [name, originalFn] of this.originalFns) {
      (this.runtime as unknown as Record<string, unknown>)[name] = originalFn;
    }

    this.originalFns.clear();
    this.isInstalled = false;
  };

  private readonly patchAnimationFrame = () => {
    const original = this.runtime.requestAnimationFrame.bind(this.runtime);
    this.originalFns.set("requestAnimationFrame", original);
    this.runtime.requestAnimationFrame = (callback) => {
      const meta = this.createTaskMeta(
        callback as unknown as AnyTaskCallback,
        "animation-frame",
        true
      );

      return original((timestamp) => {
        this.runTask(meta, () => callback(timestamp));
      });
    };
  };

  private readonly patchIdleCallback = () => {
    if (
      typeof this.runtime.requestIdleCallback !== "function" ||
      typeof this.runtime.cancelIdleCallback !== "function"
    ) {
      return;
    }

    const original = this.runtime.requestIdleCallback.bind(this.runtime);
    this.originalFns.set("requestIdleCallback", original);
    this.runtime.requestIdleCallback = (callback, options) => {
      const meta = this.createTaskMeta(
        callback as unknown as AnyTaskCallback,
        "idle-callback",
        true
      );

      return original((deadline) => {
        this.runTask(meta, () => callback(deadline));
      }, options);
    };
  };

  private readonly patchTimer = (
    name: "setInterval" | "setTimeout",
    scheduler: RuntimeTaskScheduler,
    isRecurring: boolean
  ) => {
    const original = this.runtime[name].bind(this.runtime);
    this.originalFns.set(name, original);
    this.runtime[name] = ((
      handler: TimerHandler,
      delay?: number,
      ...args: unknown[]
    ) => {
      if (typeof handler !== "function") {
        return original(handler, delay, ...args);
      }

      const meta = this.createTaskMeta(
        handler as unknown as AnyTaskCallback,
        scheduler,
        isRecurring,
        delay
      );

      return original(
        (...callbackArgs: unknown[]) => {
          this.runTask(meta, () => handler(...callbackArgs));
        },
        delay,
        ...args
      );
    }) as typeof window.setTimeout;
  };

  private readonly createTaskMeta = (
    callback: AnyTaskCallback,
    scheduler: RuntimeTaskScheduler,
    isRecurring: boolean,
    delayMs?: number
  ): RuntimeTaskMeta => {
    const source = toTaskSource();
    const rawSource = toTaskSource({ includePerformanceSource: true });

    return {
      delayMs,
      id: `${scheduler}:${callback.name || "anonymous"}:${source || "unknown"}`,
      ignore:
        PROFILER_CALLBACK_NAMES.has(callback.name) ||
        !!(rawSource && PERFORMANCE_SOURCE_PATTERN.test(rawSource)),
      isRecurring,
      label: toTaskLabel({ callback, scheduler, source }),
      scheduler,
      source,
    };
  };

  private readonly runTask = (meta: RuntimeTaskMeta, callback: () => void) => {
    if (meta.ignore) {
      callback();
      return;
    }

    const startedAt = getNow();

    try {
      callback();
    } finally {
      const endedAt = getNow();

      this.recentRuns.append({
        cadenceMs: meta.delayMs,
        delayMs: meta.delayMs,
        durationMs: Math.max(0, endedAt - startedAt),
        endedAt,
        id: meta.id,
        isRecurring: meta.isRecurring,
        label: meta.label,
        scheduler: meta.scheduler,
        source: meta.source,
        startedAt,
      });
    }
  };
}
