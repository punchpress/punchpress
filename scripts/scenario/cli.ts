import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { verificationRevision } from "../verification-revision";
import { type CheckRecord, ScenarioCheckError } from "./actions";
import { verifyStressFixture } from "./baseline";
import {
  captureCheckpoint,
  installScenarioRecording,
  openStressDocument,
} from "./recording";
import {
  type ScenarioReport,
  writeIndex,
  writeScenarioReport,
} from "./reporting";
import { scenarios, type ScenarioDefinition } from "./scenarios";
import { STRESS_FIXTURE_PATH, writeStressDesign } from "./stress-fixture";

const VIEWPORT = { height: 1200, width: 1920 };

interface Options {
  headed: boolean;
  record: boolean;
  scenarioId: string;
}

const parseOptions = (args: string[]): Options => {
  const scenarioId = args.find((arg) => !arg.startsWith("-")) || "all";
  return {
    headed: args.includes("--headed"),
    record: args.includes("--record"),
    scenarioId,
  };
};

const getPort = () =>
  execFileSync("dev-port", ["1"], { encoding: "utf8" }).trim();

const serverIsReady = async (url: string) => {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
};

const ensureServer = async (port: string) => {
  const url = `http://127.0.0.1:${port}`;
  if (await serverIsReady(url)) {
    return null;
  }

  const server = spawn(
    process.execPath,
    ["run", "--cwd", "apps/web", "dev", "--host", "127.0.0.1", "--port", port],
    { cwd: process.cwd(), env: process.env, stdio: "ignore" }
  );
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await serverIsReady(url)) {
      return server;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  server.kill();
  throw new Error(`Web server did not start at ${url}`);
};

const selectScenarios = (scenarioId: string) => {
  if (scenarioId === "all") {
    return scenarios;
  }
  const selected = scenarios.find((scenario) => scenario.id === scenarioId);
  if (!selected) {
    throw new Error(
      `Unknown scenario ${scenarioId}; choose one of ${scenarios.map((scenario) => scenario.id).join(", ")}`
    );
  }
  return [selected];
};

const runScenario = async (
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  scenario: ScenarioDefinition,
  fixtureBytes: Uint8Array,
  artifactDirectory: string,
  options: Options,
  baseURL: string
): Promise<ScenarioReport> => {
  const scenarioDirectory = path.join(artifactDirectory, scenario.id);
  const screenshotDirectory = path.join(scenarioDirectory, "screenshots");
  await mkdir(screenshotDirectory, { recursive: true });
  const revision = verificationRevision();
  const checks: CheckRecord[] = [];
  let status: ScenarioReport["status"] = "inconclusive";
  const screenshots: string[] = [];
  const context = await browser.newContext({
    baseURL,
    recordVideo: options.record
      ? { dir: scenarioDirectory, size: VIEWPORT }
      : undefined,
    viewport: VIEWPORT,
  });
  const page = await context.newPage();
  await context.tracing.start({
    screenshots: true,
    snapshots: true,
    sources: true,
  });
  let error: string | null = null;
  let trace: string | null = null;
  let video: string | null = null;
  const checkpoint = async (name: string) => {
    const screenshot = await captureCheckpoint(page, screenshotDirectory, name);
    screenshots.push(screenshot);
    return screenshot;
  };

  try {
    await installScenarioRecording(page, fixtureBytes);
    await openStressDocument(page);
    await checkpoint("00-open");
    await verifyStressFixture(page, checks);
    const baselineChecks = checks.length;
    await scenario.run({ checkpoint, checks, page });
    if (checks.length === baselineChecks)
      throw new Error("No scenario checks ran");
    status = "passed";
  } catch (caught) {
    if (caught instanceof ScenarioCheckError) status = "failed";
    error = caught instanceof Error ? caught.message : String(caught);
    try {
      await checkpoint("failure");
    } catch (checkpointError) {
      error += `; failure screenshot unavailable: ${String(checkpointError)}`;
    }
    trace = path.join(scenarioDirectory, "failure-trace.zip");
    try {
      await context.tracing.stop({ path: trace });
    } catch (traceError) {
      error += `; failure trace unavailable: ${String(traceError)}`;
      trace = null;
    }
  }

  if (!trace) {
    await context.tracing.stop();
  }
  const pageVideo = page.video();
  await context.close();
  if (pageVideo) {
    const source = await pageVideo.path();
    video = path.join(scenarioDirectory, `${scenario.id}.webm`);
    if (source !== video) {
      await rename(source, video);
    }
  }

  const report: ScenarioReport = {
    checks,
    description: scenario.description,
    error,
    id: scenario.id,
    screenshots,
    revision,
    status,
    trace,
    video,
  };
  await writeScenarioReport(
    scenarioDirectory,
    report,
    evidenceFixture(artifactDirectory)
  );
  return report;
};

const evidenceFixture = (directory: string) =>
  path.join(directory, path.basename(STRESS_FIXTURE_PATH));

const main = async () => {
  const options = parseOptions(process.argv.slice(2));
  const selected = selectScenarios(options.scenarioId);
  if (!existsSync(STRESS_FIXTURE_PATH)) {
    await writeStressDesign(STRESS_FIXTURE_PATH);
  }
  const fixtureBytes = new Uint8Array(await readFile(STRESS_FIXTURE_PATH));
  const runName = `${new Date().toISOString().replaceAll(/[:.]/g, "-")}-${options.scenarioId}`;
  const artifactDirectory = path.join(
    process.cwd(),
    ".sync-data",
    "scenarios",
    runName
  );
  await mkdir(artifactDirectory, { recursive: true });
  await writeFile(evidenceFixture(artifactDirectory), fixtureBytes);
  const port = getPort();
  const server = await ensureServer(port);
  const baseURL = `http://127.0.0.1:${port}`;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  let reports: ScenarioReport[] = [];
  try {
    browser = await chromium.launch({ headless: !options.headed });
    for (const scenario of selected) {
      console.log(`[scenario] ${scenario.id}: ${scenario.description}`);
      const report = await runScenario(
        browser,
        scenario,
        fixtureBytes,
        artifactDirectory,
        options,
        baseURL
      );
      reports = [...reports, report];
      console.log(
        `[scenario] ${report.status}: ${path.join(artifactDirectory, scenario.id, "report.md")}`
      );
    }
  } finally {
    await browser?.close();
    server?.kill();
  }
  await writeIndex(
    artifactDirectory,
    runName,
    reports,
    evidenceFixture(artifactDirectory)
  );
  const failed = reports.some((report) => report.status !== "passed");
  console.log(
    `[scenario] evidence: ${path.join(artifactDirectory, "index.html")}`
  );
  console.log(`[scenario] fixture: ${STRESS_FIXTURE_PATH}`);
  if (failed) {
    process.exitCode = 1;
  }
};

main().catch((error) => {
  console.error(
    error instanceof Error ? error.stack || error.message : String(error)
  );
  process.exitCode = 1;
});
