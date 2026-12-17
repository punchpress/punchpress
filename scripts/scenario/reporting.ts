import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { CheckRecord } from "./actions";

export interface ScenarioReport {
  checks: CheckRecord[];
  description: string;
  error: string | null;
  id: string;
  screenshots: string[];
  revision: string;
  status: "failed" | "inconclusive" | "passed";
  trace: string | null;
  video: string | null;
}

const relativeLink = (from: string, target: string) =>
  path.relative(from, target).split(path.sep).join("/");

const renderValue = (value: unknown) => `\`${JSON.stringify(value)}\``;

export const writeScenarioReport = async (
  reportDirectory: string,
  report: ScenarioReport,
  fixturePath: string
) => {
  const reportPath = path.join(reportDirectory, "report.md");
  const replayCommand = `bun run scenario ${report.id}`;
  const lines = [
    `# ${report.id}`,
    "",
    report.description,
    "",
    `Status: **${report.status}**`,
    `Revision: ${report.revision}`,
    `Replay: \`${replayCommand}\``,
    "",
    "## Evidence",
    "",
    `Fixture: [punchpress-stress.design](${relativeLink(reportDirectory, fixturePath)})`,
    ...report.screenshots.map(
      (screenshot) =>
        `- [${path.basename(screenshot)}](${relativeLink(reportDirectory, screenshot)})`
    ),
    ...(report.video
      ? [
          `- [full-resolution recording](${relativeLink(reportDirectory, report.video)})`,
        ]
      : []),
    ...(report.trace
      ? [`- [Playwright trace](${relativeLink(reportDirectory, report.trace)})`]
      : []),
    "",
    "## Actual vs expected",
    "",
    "| Check | Actual | Expected | Result |",
    "| --- | --- | --- | --- |",
    ...report.checks.map(
      (check) =>
        `| ${check.label} | ${renderValue(check.actual)} | ${renderValue(check.expected)} | ${check.pass ? "pass" : "FAIL"} |`
    ),
    "",
    ...(report.error
      ? ["## Failure", "", `\`${report.error.replaceAll("`", "'")}\``, ""]
      : []),
  ];
  await writeFile(reportPath, `${lines.join("\n")}\n`);
  await writeFile(
    path.join(reportDirectory, "report.json"),
    `${JSON.stringify({ ...report, fixturePath, replayCommand }, null, 2)}\n`
  );
  return reportPath;
};

export const writeIndex = async (
  artifactDirectory: string,
  runName: string,
  reports: ScenarioReport[],
  fixturePath: string
) => {
  const markdown = [
    `# PunchPress recorded scenarios — ${runName}`,
    "",
    "Evidence is generated on demand from the native stress document and the real web editor.",
    "",
    `Fixture: [punchpress-stress.design](${relativeLink(artifactDirectory, fixturePath)})`,
    "",
    "| Scenario | Status | Report | Recording |",
    "| --- | --- | --- | --- |",
    ...reports.map((report) => {
      const directory = path.join(artifactDirectory, report.id);
      return `| ${report.id} | **${report.status}** | [actual vs expected](${relativeLink(artifactDirectory, path.join(directory, "report.md"))}) | ${report.video ? `[webm](${relativeLink(artifactDirectory, report.video)})` : "—"} |`;
    }),
    "",
  ].join("\n");
  await writeFile(path.join(artifactDirectory, "index.md"), `${markdown}\n`);

  const htmlRows = reports
    .map((report) => {
      const directory = path.join(artifactDirectory, report.id);
      const reportLink = relativeLink(
        artifactDirectory,
        path.join(directory, "report.md")
      );
      const videoLink = report.video
        ? `<a href="${relativeLink(artifactDirectory, report.video)}">webm</a>`
        : "—";
      return `<tr><td>${report.id}</td><td><strong>${report.status}</strong></td><td><a href="${reportLink}">actual vs expected</a></td><td>${videoLink}</td></tr>`;
    })
    .join("");
  await writeFile(
    path.join(artifactDirectory, "index.html"),
    `<!doctype html><meta charset="utf-8"><title>PunchPress scenarios — ${runName}</title><style>body{font:16px system-ui;max-width:1000px;margin:40px auto;padding:0 24px;background:#f6f1e8;color:#17212b}table{border-collapse:collapse;width:100%;background:white}td,th{padding:12px;border:1px solid #d7d0c5;text-align:left}a{color:#457b9d}</style><h1>PunchPress recorded scenarios</h1><p>${runName}</p><p><a href="${relativeLink(artifactDirectory, fixturePath)}">Download stress fixture</a></p><table><thead><tr><th>Scenario</th><th>Status</th><th>Report</th><th>Recording</th></tr></thead><tbody>${htmlRows}</tbody></table>`
  );
};
