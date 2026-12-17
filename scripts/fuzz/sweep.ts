import { existsSync, mkdirSync } from "node:fs";
import { parsePunchFile } from "../../packages/punch-schema/src/index";
import { verificationRevision } from "../verification-revision";
import { applyAction } from "./apply";
import { makeFailure, FuzzError } from "./errors";
import { generateAction } from "./generate";
import { documentHash, assertInvariants, sessionHash } from "./inspect";
import { RandomSource } from "./random";
import { writeSweepArtifacts } from "./report";
import { createSeededEditor } from "./scene";
import type {
  CaseTrace,
  CoverageSummary,
  FailureTrace,
  FuzzAction,
  StepTrace,
  SweepLedger,
} from "./types";

export interface SweepOptions {
  artifactDir: string;
  id: string;
  seedCount: number;
  seedStart: number;
  stepsPerSeed: number;
}

export const runSweep = (options: SweepOptions): SweepLedger => {
  if (existsSync(`${options.artifactDir}/ledger.json`)) {
    throw new Error("This sweep already exists. Choose another --run-id.");
  }
  const ledger: SweepLedger = {
    cases: [],
    coverage: emptyCoverage(),
    run: {
      id: options.id,
      revision: verificationRevision(),
      replayCommand: `bun run fuzz -- --replay ${Bun.$.escape(`${options.artifactDir}/ledger.json`)} --repeat 3 --minimize`,
      seedCount: options.seedCount,
      seedStart: options.seedStart,
      startedAt: new Date().toISOString(),
      stepsPerSeed: options.stepsPerSeed,
    },
    schemaVersion: 1,
  };

  const signatures = new Set<string>();
  for (let offset = 0; offset < options.seedCount; offset += 1) {
    const seed = (options.seedStart + offset) >>> 0;
    const result = runCase(seed, options.stepsPerSeed, ledger.coverage);
    ledger.cases.push(result);
    if (result.failure) {
      signatures.add(result.failure.phase + ":" + result.failure.signature);
      if (signatures.size >= 3) break;
    }
  }

  ledger.coverage.casesFailed = ledger.cases.filter(
    (entry) => entry.status === "failed"
  ).length;
  ledger.coverage.casesPassed = ledger.cases.filter(
    (entry) => entry.status === "passed"
  ).length;
  mkdirSync(options.artifactDir, { recursive: true });
  writeSweepArtifacts(ledger, options.artifactDir);
  return ledger;
};

const runCase = (
  seed: number,
  stepsPerSeed: number,
  coverage: CoverageSummary
): CaseTrace => {
  let editor = createSeededEditor(seed, "varied");
  const random = new RandomSource(seed ^ 0x9e37_79b9);
  const actions: FuzzAction[] = [];
  const steps: StepTrace[] = [];
  let failure: FailureTrace | undefined;
  let finalDocumentHash = "unavailable";
  let finalSessionHash = "unavailable";
  let finalNodeCount = 0;

  try {
    for (let step = 0; step < stepsPerSeed; step += 1) {
      const beforeDocumentHash =
        steps.at(-1)?.afterDocumentHash ?? safeDocumentHash(editor);
      const beforeSessionHash =
        steps.at(-1)?.afterSessionHash ?? safeSessionHash(editor);
      let action: FuzzAction = { op: "set-tool", tool: "pointer" };
      try {
        action = generateAction(editor, random);
        actions.push(action);
        increment(coverage.actionCounts, action.op);
      } catch (error) {
        failure = makeFailure(
          new FuzzError("harness-error", "action", String(error)),
          "action",
          step,
          action,
          beforeDocumentHash,
          beforeSessionHash
        );
        break;
      }

      let phase: "action" | "invariant" = "action";
      try {
        const nextEditor = applyAction(editor, action, (check) => {
          if (typeof check === "string") increment(coverage.checks, check);
          else increment(coverage.skipped, `${action.op}: ${check.skipped}`);
        });
        if (nextEditor !== editor) {
          editor.dispose();
          editor = nextEditor;
        }
        phase = "invariant";
        assertInvariants(editor);
        parsePunchFile(editor.document.serialize());
        const afterDocumentHash = documentHash(editor);
        const afterSessionHash = sessionHash(editor);
        const documentMutated = afterDocumentHash !== beforeDocumentHash;
        const sessionMutated = afterSessionHash !== beforeSessionHash;
        steps.push({
          action,
          afterDocumentHash,
          afterSessionHash,
          documentMutated,
          sessionMutated,
          step,
        });
        increment(coverage.checks, "invariants");
        increment(coverage.checks, "serialized-snapshot");
        increment(coverage.actionDocumentMutations, action.op, documentMutated);
        increment(coverage.actionSessionMutations, action.op, sessionMutated);
        for (const node of editor.nodes.all) {
          increment(coverage.nodeTypes, node.type);
        }
        coverage.stepsExecuted += 1;
      } catch (error) {
        failure = makeFailure(
          error,
          error instanceof FuzzError ? error.phase : phase,
          step,
          action,
          beforeDocumentHash,
          beforeSessionHash,
          safeDocumentHash(editor),
          safeSessionHash(editor)
        );
        break;
      }
    }
  } finally {
    finalDocumentHash = safeDocumentHash(editor);
    finalSessionHash = safeSessionHash(editor);
    finalNodeCount = editor.nodes.all.length;
    editor.dispose();
  }

  return {
    actions,
    scene: "varied",
    ...(failure
      ? { failure, status: "failed" as const }
      : { status: "passed" as const }),
    final: {
      documentHash: failure?.afterDocumentHash ?? finalDocumentHash,
      nodeCount: finalNodeCount,
      sessionHash: failure?.afterSessionHash ?? finalSessionHash,
    },
    seed,
    steps,
  };
};

const emptyCoverage = (): CoverageSummary => ({
  actionCounts: {},
  actionDocumentMutations: {},
  actionSessionMutations: {},
  casesFailed: 0,
  casesPassed: 0,
  checks: {},
  skipped: {},
  nodeTypes: {},
  stepsExecuted: 0,
});

const increment = (
  values: Record<string, number>,
  key: string,
  enabled = true
) => {
  if (enabled) {
    values[key] = (values[key] ?? 0) + 1;
  }
};

const safeDocumentHash = (editor: Parameters<typeof documentHash>[0]) => {
  try {
    return documentHash(editor);
  } catch {
    return "unavailable";
  }
};

const safeSessionHash = (editor: Parameters<typeof sessionHash>[0]) => {
  try {
    return sessionHash(editor);
  } catch {
    return "unavailable";
  }
};
