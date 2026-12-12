import { performanceBenchmarks } from "../../apps/web/src/performance/performance-benchmarks";

export type BenchmarkCliOptions = {
  benchmarkId: string;
  browser: string | null;
  dpr: number | null;
  flame: boolean;
  frames: number | null;
  headed: boolean;
  json: boolean;
  list: boolean;
  nodeCount: number | null;
  production: boolean;
  reuseBuild: boolean;
  timeoutMs: number;
  trace: boolean;
  trials: number;
  viewport: string | null;
};

export const listBenchmarks = (json = false) => {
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

export const printUsage = () => {
  console.log(
    "Usage: bun run perf [--headed] [--json] [--flame] [--trace] [--frames <count>] [--node-count <count>] [--timeout-ms <ms>] [--dpr <scale>] [--browser chromium] [--viewport <width>x<height>] [--prod] [--reuse-build] [--trials <count>] <benchmark-id>"
  );
  console.log(
    "Usage: bun run perf:json <benchmark-id> | bun run perf:flame <benchmark-id> | bun run perf:trace <benchmark-id>"
  );
  console.log("Use --list to show available benchmarks.");
};

export const parseArgs = (args: string[]): BenchmarkCliOptions => {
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
