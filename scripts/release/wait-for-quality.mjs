#!/usr/bin/env node

import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const POLL_INTERVAL_MS = 15_000;
const TIMEOUT_MS = 25 * 60_000;

const readLatestQualityRun = async (commit) => {
  const { stdout } = await execFileAsync("gh", [
    "run",
    "list",
    "--workflow",
    "quality.yml",
    "--commit",
    commit,
    "--limit",
    "1",
    "--json",
    "status,conclusion,url",
  ]);

  return JSON.parse(stdout)[0] ?? null;
};

export const waitForQuality = async ({
  commit,
  deadline = Date.now() + TIMEOUT_MS,
  pause = () => sleep(POLL_INTERVAL_MS),
  readRun = readLatestQualityRun,
}) => {
  while (Date.now() < deadline) {
    const run = await readRun(commit);

    if (run?.status === "completed") {
      if (run.conclusion === "success") {
        return run;
      }
      throw new Error(
        `Quality ended as "${run.conclusion}" for ${commit}: ${run.url}. Get it green, then re-run this release.`
      );
    }

    await pause();
  }

  throw new Error(`Quality did not finish for ${commit} in time.`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const run = await waitForQuality({ commit: process.argv[2] });
    console.log(`Quality passed: ${run.url}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
