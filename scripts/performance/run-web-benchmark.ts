import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { findPerformanceBenchmark } from "../../apps/web/src/performance/performance-benchmarks";
import { listBenchmarks, parseArgs, printUsage } from "./cli-args";
import {
  type BenchmarkResultRecord,
  buildTrialStats,
  printBenchmarkOutput,
} from "./format-results";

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

  const results: BenchmarkResultRecord[] = [];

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

    results.push(
      JSON.parse(
        readFileSync(resultArtifactPath, "utf8")
      ) as BenchmarkResultRecord
    );
  }

  const result = results.at(-1);
  if (!result) {
    process.exitCode = 1;
    return;
  }

  const trialStats = buildTrialStats(results, cpuCount, load1m, options.trials);

  printBenchmarkOutput({
    benchmarkLabel: benchmark.label,
    cpuCount,
    json: options.json,
    result,
    resultArtifactPath,
    snapshotArtifactPath,
    trace: options.trace,
    traceArtifactPath,
    trialStats,
  });
};

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
