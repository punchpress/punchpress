import { writeFileSync } from "node:fs";
import type { Finding, ReplayCaseResult, SweepLedger } from "./types";

export const writeSweepArtifacts = (
  ledger: SweepLedger,
  artifactDir: string
) => {
  writeFileSync(
    `${artifactDir}/ledger.json`,
    `${JSON.stringify(ledger, null, 2)}\n`
  );
  writeFileSync(
    `${artifactDir}/raw-traces.jsonl`,
    `${ledger.cases.map((entry) => JSON.stringify(entry)).join("\n")}\n`
  );
  writeFileSync(`${artifactDir}/report.md`, sweepReport(ledger));
};

export const writeTriageArtifacts = (
  ledger: SweepLedger,
  findings: Finding[],
  triage: { results: ReplayCaseResult[]; revision: string },
  artifactDir: string
) => {
  writeFileSync(
    `${artifactDir}/triaged-ledger.json`,
    `${JSON.stringify(triage, null, 2)}\n`
  );
  writeFileSync(
    `${artifactDir}/report.md`,
    triageReport(ledger, findings, triage.results, triage.revision)
  );
  writeFileSync(
    `${artifactDir}/minimal-actions.json`,
    `${JSON.stringify(
      findings.map((finding) => ({
        id: finding.id,
        seed: finding.caseSeeds[0],
        scene: ledger.cases.find((c) => c.seed === finding.caseSeeds[0])?.scene,
        actions: finding.minimalActions,
      })),
      null,
      2
    )}\n`
  );
};

const sweepReport = (ledger: SweepLedger) => {
  const failures = ledger.cases.filter((entry) => entry.failure);
  return [
    `# Editor fuzz sweep: ${ledger.run.id}`,
    "",
    `Revision: ${ledger.run.revision}`,
    `Started: ${ledger.run.startedAt}`,
    `Seeds: ${ledger.run.seedStart}..${ledger.cases.at(-1)?.seed} (${ledger.cases.length} of ${ledger.run.seedCount} planned)`,
    `Steps per seed: ${ledger.run.stepsPerSeed}`,
    `Cases: ${ledger.coverage.casesPassed} without failures, ${ledger.coverage.casesFailed} failed`,
    `Steps executed: ${ledger.coverage.stepsExecuted}`,
    "",
    "This is the frozen sweep ledger. Failures are observations, not yet triaged verdicts.",
    "",
    "## Coverage",
    "",
    coverageTable(ledger),
    "",
    "## Checks and node types",
    "",
    `Skipped (inconclusive): ${countSummary(ledger.coverage.skipped)}`,
    "",
    `Checks: ${countSummary(ledger.coverage.checks)}`,
    `Node types observed: ${countSummary(ledger.coverage.nodeTypes)}`,
    "",
    "## Failures",
    "",
    failures.length === 0
      ? "No failures were observed in this sweep."
      : failures.map(failureRow).join("\n"),
    "",
    "Replay every reported case with:",
    "",
    `\`${ledger.run.replayCommand}\``,
    "",
    "The complete action sequences, per-step hashes, stacks, and raw JSONL traces are in `ledger.json` and `raw-traces.jsonl`.",
    "",
  ].join("\n");
};

const triageReport = (
  ledger: SweepLedger,
  findings: Finding[],
  results: ReplayCaseResult[],
  revision: string
) => {
  const cases = ledger.cases.filter((entry) => entry.failure);
  return [
    `# Editor fuzz triage: ${ledger.run.id}`,
    "",
    `Baseline revision: ${ledger.run.revision ?? "unknown"}`,
    `Replay revision: ${revision}`,
    `Baseline failures: ${cases.length}`,
    `Reproduced signature groups: ${findings.length}`,
    "",
    "Replay status is based on repeated saved-action replay. A shared error signature is a lead. Verify the cause, impact and severity independently.",
    "",
    findings.length === 0
      ? "No distinct product finding was reproduced. See the reconciliation ledger for harness and non-reproduced cases."
      : findings.map(findingDetails).join("\n\n"),
    "",
    "## Reconciliation",
    ...results.map((result) => {
      const reason = result.repetitions.find(
        (attempt) => attempt.divergence
      )?.divergence;
      return `- Seed ${result.caseSeed}: ${result.status} (${result.repetitions.length} attempts)${reason ? ` — ${reason}` : ""}`;
    }),
    "",
    "Every baseline failure is present in `triaged-ledger.json`, including duplicates, harness errors, intermittent cases, and cases that did not reproduce.",
    "",
  ].join("\n");
};

const coverageTable = (ledger: SweepLedger) => {
  const actions = Object.keys(ledger.coverage.actionCounts).sort();
  const lines = [
    "| Action | Attempts | Document mutations | Session mutations |",
    "| --- | ---: | ---: | ---: |",
  ];
  for (const action of actions) {
    lines.push(
      `| \`${action}\` | ${ledger.coverage.actionCounts[action]} | ${ledger.coverage.actionDocumentMutations[action] ?? 0} | ${ledger.coverage.actionSessionMutations[action] ?? 0} |`
    );
  }
  return lines.join("\n");
};

const countSummary = (values: Record<string, number>) => {
  const entries = Object.entries(values).sort(([first], [second]) =>
    first.localeCompare(second)
  );
  return entries.length === 0
    ? "none"
    : entries.map(([key, value]) => `\`${key}\`=${value}`).join(", ");
};

const failureRow = (entry: SweepLedger["cases"][number]) => {
  const failure = entry.failure;
  if (!failure) {
    return "";
  }
  return `- seed \`${entry.seed}\`, step \`${failure.step}\`, \`${failure.action.op}\`, ${failure.classification}/${failure.phase}: ${failure.signature}`;
};

const findingDetails = (finding: Finding) => {
  return [
    `### ${finding.id}: ${finding.signature}`,
    "",
    `- Replay: ${finding.replayStatus}`,
    `- Baseline seeds: ${finding.caseSeeds.join(", ")}`,
    `- Duplicate cases: ${finding.duplicates}`,
    "",
    `Representative saved actions (seed ${finding.caseSeeds[0]}):`,
    "",
    "```json",
    JSON.stringify(finding.minimalActions, null, 2),
    "```",
  ].join("\n");
};
