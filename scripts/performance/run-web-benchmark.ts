import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  findPerformanceBenchmark,
  performanceBenchmarks,
} from "../../apps/web/src/performance/performance-benchmarks";

const listBenchmarks = (json = false) => {
  const benchmarkList = performanceBenchmarks.map((benchmark) => ({
    description: benchmark.description,
    id: benchmark.id,
    label: benchmark.label,
  }));

  if (json) {
    console.log(JSON.stringify(benchmarkList, null, 2));
    return;
  }

  console.log("Available web performance benchmarks:");
  for (const benchmark of benchmarkList) {
    console.log(`  ${benchmark.id} - ${benchmark.label}`);
  }
};

const printUsage = () => {
  console.log(
    "Usage: bun run perf [--headed] [--json] [--flame] [--trace] [--frames <count>] [--node-count <count>] [--timeout-ms <ms>] [--dpr <scale>] [--browser chromium] [--viewport <width>x<height>] [--prod] [--reuse-build] [--trials <count>] <benchmark-id>"
  );
  console.log(
    "Usage: bun run perf:json <benchmark-id> | bun run perf:flame <benchmark-id> | bun run perf:trace <benchmark-id>"
  );
  console.log("Use --list to show available benchmarks.");
};

const formatSummary = (summary: {
  fps: number;
  maxFrameMs: number;
  p50FrameMs: number;
  p95FrameMs: number;
  slowFrameCount: number;
}) => {
  return [
    `fps=${Math.round(summary.fps)}`,
    `p50=${summary.p50FrameMs.toFixed(1)}ms`,
    `p95=${summary.p95FrameMs.toFixed(1)}ms`,
    `max=${summary.maxFrameMs.toFixed(1)}ms`,
    `slow=${summary.slowFrameCount}`,
  ].join(" ");
};

const summarizeNumbers = (values: number[]) => {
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

const formatRange = (
  stat: { max: number; median: number; min: number },
  unit = "ms"
) =>
  `${stat.median.toFixed(1)}${unit} [${stat.min.toFixed(1)}-${stat.max.toFixed(1)}${unit}]`;

const toCliResult = (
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

const parseArgs = (args: string[]) => {
  let benchmarkId = "";
  let headed = false;
  let json = false;
  let list = false;
  let flame = false;
  let trace = false;
  let frames: number | null = null;
  let nodeCount: number | null = null;
  let timeoutMs = 300_000;
  let dpr: number | null = null;
  let browser: string | null = null;
  let viewport: string | null = null;
  let production = false;
  let reuseBuild = false;
  let trials = 1;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--headed") {
      headed = true;
      continue;
    }

    if (arg === "--json") {
      json = true;
      continue;
    }

    if (arg === "--flame") {
      flame = true;
      continue;
    }

    if (arg === "--trace") {
      trace = true;
      continue;
    }

    if (arg === "--list") {
      list = true;
      continue;
    }

    if (arg === "--timeout-ms") {
      const value = args[index + 1];

      if (!value) {
        throw new Error("Missing value for --timeout-ms");
      }

      timeoutMs = Number(value);

      if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
        throw new Error(`Invalid --timeout-ms value: ${value}`);
      }

      index += 1;
      continue;
    }

    if (arg === "--trials") {
      trials = Number(args[index + 1]);

      if (!Number.isInteger(trials) || trials < 1) {
        throw new Error(`Invalid --trials value: ${args[index + 1]}`);
      }

      index += 1;
      continue;
    }

    if (arg === "--prod") {
      production = true;
      continue;
    }

    if (arg === "--reuse-build") {
      reuseBuild = true;
      continue;
    }

    if (arg === "--dpr") {
      dpr = Number(args[index + 1]);

      if (!(Number.isFinite(dpr) && dpr > 0)) {
        throw new Error(`Invalid --dpr value: ${args[index + 1]}`);
      }

      index += 1;
      continue;
    }

    if (arg === "--browser") {
      browser = args[index + 1] || "";

      if (browser !== "chromium") {
        throw new Error(`Unsupported --browser value: ${browser}`);
      }

      index += 1;
      continue;
    }

    if (arg === "--viewport") {
      viewport = args[index + 1] || "";

      if (!/^\d+x\d+$/.test(viewport)) {
        throw new Error(`Invalid --viewport value: ${viewport}`);
      }

      index += 1;
      continue;
    }

    if (arg === "--frames" || arg === "--node-count") {
      const value = args[index + 1];

      if (!value) {
        throw new Error(`Missing value for ${arg}`);
      }

      const numberValue = Number(value);

      if (!Number.isFinite(numberValue) || numberValue <= 0) {
        throw new Error(`Invalid ${arg} value: ${value}`);
      }

      if (arg === "--frames") {
        frames = numberValue;
      } else {
        nodeCount = numberValue;
      }

      index += 1;
      continue;
    }

    if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    }

    if (benchmarkId) {
      throw new Error(`Unexpected extra argument: ${arg}`);
    }

    benchmarkId = arg;
  }

  return {
    benchmarkId,
    browser,
    dpr,
    flame,
    frames,
    headed,
    json,
    list,
    nodeCount,
    production,
    reuseBuild,
    trace,
    trials,
    timeoutMs,
    viewport,
  };
};

const run = async () => {
  const options = parseArgs(process.argv.slice(2));

  if (options.list) {
    listBenchmarks(options.json);
    return;
  }

  if (!options.benchmarkId) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const benchmark = findPerformanceBenchmark(options.benchmarkId);

  if (!benchmark) {
    console.error(`Unknown benchmark: ${options.benchmarkId}`);
    listBenchmarks(options.json);
    process.exitCode = 1;
    return;
  }

  const artifactDirectory = path.join(process.cwd(), ".context", "performance");
  const snapshotArtifactPath = path.join(
    artifactDirectory,
    `${benchmark.id}-snapshot.json`
  );
  const resultArtifactPath = path.join(
    artifactDirectory,
    `${benchmark.id}-result.json`
  );
  const traceArtifactPath = path.join(
    artifactDirectory,
    `${benchmark.id}-trace.json`
  );
  const args = [
    "x",
    "playwright",
    "test",
    "--config",
    "playwright.performance.config.ts",
    "apps/web/tests/performance/benchmark-runner.spec.ts",
  ];

  if (options.headed) {
    args.push("--headed");
  }

  const cpuCount = os.cpus().length;
  const [load1m = 0] = os.loadavg();
  if (load1m > cpuCount * 0.75 && !options.json) {
    console.warn(
      `[perf] Warning: host load1m=${load1m.toFixed(2)} on ${cpuCount} CPUs (>75%). Results may be noisy.`
    );
  }

  const results: Array<Record<string, any>> = [];

  for (let trial = 0; trial < options.trials; trial += 1) {
    const reuseBuildForTrial = options.reuseBuild || trial > 0;
    const exitCode = await new Promise<number>((resolve, reject) => {
      const child = spawn("bun", args, {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PUNCHPRESS_BENCHMARK_ID: benchmark.id,
          PUNCHPRESS_PERFORMANCE_RESULT_PATH: resultArtifactPath,
          PUNCHPRESS_PERFORMANCE_SNAPSHOT_PATH: snapshotArtifactPath,
          PUNCHPRESS_PERFORMANCE_TRACE_PATH: traceArtifactPath,
          PUNCHPRESS_PERFORMANCE_TIMEOUT_MS: String(options.timeoutMs),
          ...(options.frames
            ? { PUNCHPRESS_BENCHMARK_FRAMES: String(options.frames) }
            : {}),
          ...(options.nodeCount
            ? { PUNCHPRESS_BENCHMARK_NODE_COUNT: String(options.nodeCount) }
            : {}),
          ...(options.production ? { PUNCHPRESS_PERF_PROD: "1" } : {}),
          ...(reuseBuildForTrial ? { PUNCHPRESS_PERF_REUSE_BUILD: "1" } : {}),
          ...(options.dpr
            ? { PUNCHPRESS_BENCHMARK_DPR: String(options.dpr) }
            : {}),
          ...(options.browser
            ? { PUNCHPRESS_BENCHMARK_BROWSER: options.browser }
            : {}),
          ...(options.viewport
            ? { PUNCHPRESS_BENCHMARK_VIEWPORT: options.viewport }
            : {}),
          ...(options.flame || options.trace
            ? { PUNCHPRESS_CAPTURE_FLAME_SPANS: "1" }
            : {}),
          ...(options.trace ? { PUNCHPRESS_CAPTURE_CHROME_TRACE: "1" } : {}),
        },
        stdio: "inherit",
      });

      child.on("error", reject);
      child.on("exit", (code) => resolve(code ?? 1));
    });

    if (exitCode !== 0) {
      process.exitCode = exitCode;
      return;
    }

    if (!existsSync(resultArtifactPath)) {
      console.error(`Missing benchmark result artifact: ${resultArtifactPath}`);
      process.exitCode = 1;
      return;
    }

    results.push(JSON.parse(readFileSync(resultArtifactPath, "utf8")));
  }

  const result = results.at(-1)!;
  const trialStats =
    options.trials > 1
      ? {
          cpuCount,
          fps: summarizeNumbers(results.map((r) => r.summary.fps)),
          load1m: Number(load1m.toFixed(2)),
          maxFrameMs: summarizeNumbers(
            results.map((r) => r.summary.maxFrameMs)
          ),
          p50FrameMs: summarizeNumbers(
            results.map((r) => r.summary.p50FrameMs)
          ),
          p95FrameMs: summarizeNumbers(
            results.map((r) => r.summary.p95FrameMs)
          ),
          slowFrameCount: summarizeNumbers(
            results.map((r) => r.summary.slowFrameCount)
          ),
          trials: options.trials,
        }
      : undefined;

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ...(options.trace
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
  console.log(`${benchmark.label}`);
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
  if (options.trace) {
    console.log(`trace: ${path.relative(process.cwd(), traceArtifactPath)}`);
  }
};

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
