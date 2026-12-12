import path from "node:path";

export type BenchmarkSummary = {
  fps: number;
  maxFrameMs: number;
  p50FrameMs: number;
  p95FrameMs: number;
  slowFrameCount: number;
};

export type BenchmarkResultRecord = Record<string, unknown> & {
  summary: BenchmarkSummary;
};

export type NumericSummary = {
  max: number;
  median: number;
  min: number;
};

export type TrialStats = {
  cpuCount: number;
  fps: NumericSummary;
  load1m: number;
  maxFrameMs: NumericSummary;
  p50FrameMs: NumericSummary;
  p95FrameMs: NumericSummary;
  slowFrameCount: NumericSummary;
  trials: number;
};

export const formatSummary = (summary: BenchmarkSummary) => {
  return [
    `fps=${Math.round(summary.fps)}`,
    `p50=${summary.p50FrameMs.toFixed(1)}ms`,
    `p95=${summary.p95FrameMs.toFixed(1)}ms`,
    `max=${summary.maxFrameMs.toFixed(1)}ms`,
    `slow=${summary.slowFrameCount}`,
  ].join(" ");
};

export const summarizeNumbers = (values: number[]): NumericSummary => {
  const sorted = [...values].sort((left, right) => left - right);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? (sorted[mid] ?? 0)
      : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;

  return {
    max: sorted.at(-1) ?? 0,
    median,
    min: sorted[0] ?? 0,
  };
};

export const formatRange = (stat: NumericSummary, unit = "ms") =>
  `${stat.median.toFixed(1)}${unit} [${stat.min.toFixed(1)}-${stat.max.toFixed(1)}${unit}]`;

export const toCliResult = (
  result: Record<string, unknown>,
  resultArtifactPath: string,
  snapshotArtifactPath: string,
  traceArtifactPath?: string
) => {
  return {
    benchmarkId: result.benchmarkId,
    label: result.label,
    description: result.description,
    startedAt: result.startedAt,
    endedAt: result.endedAt,
    durationMs: result.durationMs,
    error: result.error,
    counters: result.counters,
    flameSpans: result.flameSpans,
    metrics: result.metrics,
    nodeStats: result.nodeStats,
    options: result.options,
    spans: result.spans,
    summary: result.summary,
    resultArtifactPath,
    snapshotArtifactPath,
    traceArtifactPath,
  };
};

export const buildTrialStats = (
  results: BenchmarkResultRecord[],
  cpuCount: number,
  load1m: number,
  trials: number
): TrialStats | undefined => {
  if (trials <= 1) {
    return undefined;
  }

  return {
    cpuCount,
    fps: summarizeNumbers(results.map((r) => r.summary.fps)),
    load1m: Number(load1m.toFixed(2)),
    maxFrameMs: summarizeNumbers(results.map((r) => r.summary.maxFrameMs)),
    p50FrameMs: summarizeNumbers(results.map((r) => r.summary.p50FrameMs)),
    p95FrameMs: summarizeNumbers(results.map((r) => r.summary.p95FrameMs)),
    slowFrameCount: summarizeNumbers(
      results.map((r) => r.summary.slowFrameCount)
    ),
    trials,
  };
};

export const printBenchmarkOutput = (params: {
  benchmarkLabel: string;
  cpuCount: number;
  json: boolean;
  result: BenchmarkResultRecord;
  resultArtifactPath: string;
  snapshotArtifactPath: string;
  trace: boolean;
  traceArtifactPath: string;
  trialStats?: TrialStats;
}) => {
  const {
    benchmarkLabel,
    cpuCount,
    json,
    result,
    resultArtifactPath,
    snapshotArtifactPath,
    trace,
    traceArtifactPath,
    trialStats,
  } = params;

  if (json) {
    console.log(
      JSON.stringify(
        {
          ...(trace
            ? toCliResult(
                result,
                resultArtifactPath,
                snapshotArtifactPath,
                traceArtifactPath
              )
            : toCliResult(result, resultArtifactPath, snapshotArtifactPath)),
          ...(trialStats ? { trialStats } : {}),
        },
        null,
        2
      )
    );
    return;
  }

  console.log("");
  console.log(`${benchmarkLabel}`);
  if (trialStats) {
    console.log(
      `trials=${trialStats.trials} (${cpuCount} CPUs, load1m=${trialStats.load1m})`
    );
    console.log(
      [
        `fps=${formatRange(trialStats.fps, "")}`,
        `p50=${formatRange(trialStats.p50FrameMs)}`,
        `p95=${formatRange(trialStats.p95FrameMs)}`,
        `max=${formatRange(trialStats.maxFrameMs)}`,
        `slow=${formatRange(trialStats.slowFrameCount, "")}`,
      ].join(" ")
    );
  } else {
    console.log(formatSummary(result.summary));
  }
  console.log(`result: ${path.relative(process.cwd(), resultArtifactPath)}`);
  console.log(
    `snapshot: ${path.relative(process.cwd(), snapshotArtifactPath)}`
  );
  if (trace) {
    console.log(`trace: ${path.relative(process.cwd(), traceArtifactPath)}`);
  }
};
