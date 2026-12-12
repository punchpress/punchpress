import type {
  AnyTaskCallback,
  RuntimeTaskAggregate,
  RuntimeTaskHotspot,
  RuntimeTaskRun,
  RuntimeTaskScheduler,
} from "./runtime-task-recorder-types";

const SOURCE_PATH_SPLIT_PATTERN = /[():]/;

const isPerformanceSourceLine = (line: string) => {
  return (
    line.includes("performance-controller") ||
    line.includes("/src/performance/") ||
    line.includes("/src/components/performance/")
  );
};

export const toTaskSource = ({
  includePerformanceSource = false,
}: {
  includePerformanceSource?: boolean;
} = {}) => {
  const stack = new Error("Runtime task recorder source").stack;

  if (!stack) {
    return undefined;
  }

  return stack
    .split("\n")
    .map((line) => line.trim())
    .find(
      (line) =>
        line.includes("/src/") &&
        !line.includes("runtime-task-recorder") &&
        !line.includes("runtime-task-analysis") &&
        (includePerformanceSource || !isPerformanceSourceLine(line))
    );
};

export const toTaskLabel = ({
  callback,
  scheduler,
  source,
}: {
  callback: AnyTaskCallback;
  scheduler: RuntimeTaskScheduler;
  source?: string;
}) => {
  if (callback.name) {
    return callback.name;
  }

  if (source) {
    const sourcePath = source.split("/src/").at(-1);

    if (sourcePath) {
      return `${scheduler}:${sourcePath.split(SOURCE_PATH_SPLIT_PATTERN)[0]}`;
    }
  }

  return `${scheduler}:anonymous`;
};

export const toTaskHotspots = (
  runs: RuntimeTaskRun[]
): RuntimeTaskHotspot[] => {
  const aggregates = new Map<string, RuntimeTaskAggregate>();

  for (const run of runs) {
    const aggregate =
      aggregates.get(run.id) ||
      ({
        cadenceTotalMs: 0,
        gapCount: 0,
        isRecurring: run.isRecurring,
        label: run.label,
        maxDurationMs: 0,
        runCount: 0,
        scheduler: run.scheduler,
        source: run.source,
        totalDurationMs: 0,
      } satisfies RuntimeTaskAggregate);

    aggregate.runCount += 1;
    aggregate.totalDurationMs += run.durationMs;
    aggregate.maxDurationMs = Math.max(aggregate.maxDurationMs, run.durationMs);

    if (aggregate.lastStartedAt !== undefined) {
      aggregate.cadenceTotalMs += run.startedAt - aggregate.lastStartedAt;
      aggregate.gapCount += 1;
    }

    aggregate.lastStartedAt = run.startedAt;
    aggregates.set(run.id, aggregate);
  }

  return [...aggregates.values()]
    .map((aggregate) => ({
      averageDurationMs: aggregate.totalDurationMs / aggregate.runCount,
      averageGapMs:
        aggregate.gapCount > 0
          ? aggregate.cadenceTotalMs / aggregate.gapCount
          : undefined,
      isRecurring: aggregate.isRecurring,
      label: aggregate.label,
      maxDurationMs: aggregate.maxDurationMs,
      runCount: aggregate.runCount,
      scheduler: aggregate.scheduler,
      source: aggregate.source,
      totalDurationMs: aggregate.totalDurationMs,
    }))
    .sort((left, right) => {
      return (
        right.totalDurationMs - left.totalDurationMs ||
        right.runCount - left.runCount
      );
    });
};

export const getRuntimeTaskSummary = (task: RuntimeTaskRun) => {
  const parts = [task.label, `${task.durationMs.toFixed(1)}ms`, task.scheduler];

  if (task.delayMs !== undefined) {
    parts.push(`${Math.round(task.delayMs)}ms cadence`);
  }

  return parts.join(" • ");
};
