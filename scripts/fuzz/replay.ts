import { readFileSync } from "node:fs";
import { parsePunchFile } from "../../packages/punch-schema/src/index";
import { verificationRevision } from "../verification-revision";
import { applyAction } from "./apply";
import { makeFailure, FuzzError } from "./errors";
import { assertInvariants, documentHash, sessionHash } from "./inspect";
import { writeTriageArtifacts } from "./report";
import { createSeededEditor } from "./scene";
import { buildFindings } from "./triage-findings";
import type {
  CaseTrace,
  FailureTrace,
  FuzzAction,
  ReplayCaseResult,
  SweepLedger,
} from "./types";

export interface TriageOptions {
  artifactDir: string;
  minimize: boolean;
  repeat: number;
}

interface ReplayAttempt {
  divergence?: string;
  failure: FailureTrace | null;
  status: "diverged" | "failed" | "passed";
}

export const readLedger = (path: string): SweepLedger => {
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Replay ledger is not an object.");
  }
  const ledger = parsed as Partial<SweepLedger>;
  if (ledger.schemaVersion !== 1 || !Array.isArray(ledger.cases)) {
    throw new Error("Replay ledger has an unsupported shape.");
  }
  return ledger as SweepLedger;
};

export const triageSweep = (ledger: SweepLedger, options: TriageOptions) => {
  const results: ReplayCaseResult[] = [];
  const failedCases = ledger.cases
    .filter((entry) => entry.failure)
    .sort((a, b) => a.actions.length - b.actions.length);
  const minimized = new Set<string>();
  const repeat = Math.max(1, Math.floor(options.repeat));

  for (const entry of failedCases) {
    const repetitions = Array.from({ length: repeat }, () =>
      replayCase(entry, entry.actions)
    );
    const status = classify(entry, repetitions);
    const key = entry.failure?.phase + ":" + entry.failure?.signature;
    let minimalActions: FuzzAction[] | undefined = options.minimize
      ? undefined
      : entry.actions;
    if (
      options.minimize &&
      !minimized.has(key) &&
      status === "reproduced" &&
      entry.failure?.classification === "product-error"
    ) {
      minimized.add(key);
      minimalActions = minimizeActions(entry, entry.actions, entry.failure);
    }
    results.push({
      caseSeed: entry.seed,
      expectedFailure: entry.failure ?? null,
      minimalActions,
      repetitions: repetitions.map(
        ({ divergence, failure, status: attemptStatus }) => ({
          divergence,
          failure,
          status: attemptStatus,
        })
      ),
      status,
    });
  }

  const findings = buildFindings(results);
  const triage = {
    baselineRun: ledger.run,
    findings,
    generatedAt: new Date().toISOString(),
    results,
    revision: verificationRevision(),
    schemaVersion: 1,
  };
  writeTriageArtifacts(ledger, findings, triage, options.artifactDir);
  return { findings, results };
};

const replayCase = (entry: CaseTrace, actions: FuzzAction[]): ReplayAttempt => {
  if (entry.failure && !actions[entry.failure.step]) {
    return {
      divergence: "Saved trace is missing the failing action.",
      failure: null,
      status: "diverged",
    };
  }
  let editor = createSeededEditor(entry.seed, entry.scene);
  try {
    for (let step = 0; step < actions.length; step += 1) {
      const action = actions[step];
      const beforeHashes = editorHashes(editor);
      let phase: "action" | "invariant" = "action";
      try {
        let skipped: string | undefined;
        const nextEditor = applyAction(editor, action, (check) => {
          if (typeof check !== "string") skipped = check.skipped;
        });
        if (nextEditor !== editor) {
          editor.dispose();
          editor = nextEditor;
        }
        phase = "invariant";
        assertInvariants(editor);
        parsePunchFile(editor.document.serialize());
        if (
          skipped &&
          entry.failure?.step === step &&
          entry.failure.phase === "action"
        ) {
          return {
            divergence: `Step ${step} skipped a check: ${skipped}.`,
            failure: null,
            status: "diverged",
          };
        }
        const afterDocumentHash = documentHash(editor);
        const afterSessionHash = sessionHash(editor);
        const expectedStep = entry.steps[step];
        if (
          expectedStep &&
          (expectedStep.afterDocumentHash !== afterDocumentHash ||
            expectedStep.afterSessionHash !== afterSessionHash)
        ) {
          return {
            divergence: `Step ${step} hash differs from the saved trace.`,
            failure: null,
            status: "diverged",
          };
        }
      } catch (error) {
        const failure = makeFailure(
          error,
          error instanceof FuzzError ? error.phase : phase,
          step,
          action,
          beforeHashes.documentHash,
          beforeHashes.sessionHash,
          editorHashes(editor).documentHash,
          editorHashes(editor).sessionHash
        );
        return { failure, status: "failed" };
      }
    }
    return { failure: null, status: "passed" };
  } finally {
    editor.dispose();
  }
};

const classify = (
  entry: CaseTrace,
  attempts: ReplayAttempt[]
): ReplayCaseResult["status"] => {
  if (entry.failure?.classification === "harness-error") {
    return "harness-error";
  }
  if (attempts.some((attempt) => attempt.status === "diverged")) {
    return "uncertain";
  }
  const matchingFailures = attempts.map((attempt) =>
    attempt.failure && entry.failure
      ? sameFailure(attempt.failure, entry.failure)
      : false
  );
  if (matchingFailures.every(Boolean)) {
    return "reproduced";
  }
  if (attempts.every((attempt) => attempt.status === "passed")) {
    return "not-reproduced";
  }
  if (matchingFailures.some(Boolean)) {
    return "intermittent";
  }
  return "uncertain";
};

const minimizeActions = (
  entry: CaseTrace,
  actions: FuzzAction[],
  target: FailureTrace
) => {
  let current = [...actions];
  let index = 0;
  let attempts = 0;
  while (index < current.length && attempts < 200) {
    const candidate = current.slice(0, index).concat(current.slice(index + 1));
    const attempt = replayCase(
      {
        actions: candidate,
        final: { documentHash: "", nodeCount: 0, sessionHash: "" },
        seed: entry.seed,
        scene: entry.scene,
        status: "failed",
        steps: [],
      },
      candidate
    );
    attempts += 1;
    if (attempt.failure && sameFailure(attempt.failure, target)) {
      current = candidate;
    } else {
      index += 1;
    }
  }
  return current;
};

const sameFailure = (first: FailureTrace, second: FailureTrace) => {
  return (
    first.classification === second.classification &&
    first.phase === second.phase &&
    first.signature === second.signature
  );
};

const safeHash = (read: () => string) => {
  try {
    return read();
  } catch {
    return "unavailable";
  }
};

const editorHashes = (editor: Parameters<typeof documentHash>[0]) => ({
  documentHash: safeHash(() => documentHash(editor)),
  sessionHash: safeHash(() => sessionHash(editor)),
});
