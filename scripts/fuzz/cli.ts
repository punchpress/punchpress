import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { readLedger, triageSweep } from "./replay";
import { runSweep } from "./sweep";

const main = () => {
  const args = process.argv.slice(2);
  const replayPath = option(args, "--replay");
  if (replayPath) {
    const ledger = readLedger(replayPath);
    const artifactDir =
      option(args, "--artifact-dir") ?? `${dirname(replayPath)}/triage`;
    mkdirSync(artifactDir, { recursive: true });
    const result = triageSweep(ledger, {
      artifactDir,
      minimize: args.includes("--minimize"),
      repeat: positiveInt(option(args, "--repeat"), 3),
    });
    console.log(
      JSON.stringify({
        artifactDir,
        findings: result.findings.length,
        replayedCases: result.results.length,
      })
    );
    if (result.results.some((entry) => entry.status !== "not-reproduced")) {
      process.exitCode = 1;
    }
    return;
  }

  const id = safeRunId(option(args, "--run-id") ?? `run-${Date.now()}`);
  const artifactDir =
    option(args, "--artifact-dir") ?? `.sync-data/editor-fuzz/${id}`;
  const ledger = runSweep({
    artifactDir,
    id,
    seedCount: positiveInt(option(args, "--seeds"), 100),
    seedStart: unsignedInt(option(args, "--seed-start"), 1),
    stepsPerSeed: positiveInt(option(args, "--steps"), 100),
  });
  console.log(
    JSON.stringify({
      artifactDir,
      casesFailed: ledger.coverage.casesFailed,
      casesPassed: ledger.coverage.casesPassed,
      skipped: ledger.coverage.skipped,
      stepsExecuted: ledger.coverage.stepsExecuted,
    })
  );
  if (ledger.coverage.casesFailed > 0) {
    process.exitCode = 1;
  }
};

const option = (args: string[], name: string) => {
  const index = args.indexOf(name);
  if (index < 0) {
    return undefined;
  }
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`Missing value for ${name}`);
  }
  return value;
};

const positiveInt = (value: string | undefined, fallback: number) => {
  const parsed = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Expected a positive integer, received: ${value}`);
  }
  return parsed;
};

const unsignedInt = (value: string | undefined, fallback: number) => {
  const parsed = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Expected an unsigned integer, received: ${value}`);
  }
  return parsed >>> 0;
};

const safeRunId = (value: string) => {
  const safe = value.replace(/[^a-zA-Z0-9._-]/g, "-");
  if (safe.length === 0 || safe === "." || safe === "..") {
    throw new Error(`Invalid run id: ${value}`);
  }
  return safe;
};

main();
