import { execFileSync, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { resolveTestTargets } from "./resolver.ts";
import type { TestTargetResult } from "./types.ts";

const MAX_DISPLAYED_UNIT_TESTS = 25;

interface CliOptions {
  inputs: string[];
  json: boolean;
  run: boolean;
  useGit: boolean;
}

const parseArgs = (argv: string[]): CliOptions => {
  const options: CliOptions = {
    inputs: [],
    json: false,
    run: false,
    useGit: false,
  };

  for (const arg of argv) {
    if (arg === "--run") {
      options.run = true;
    } else if (arg === "--git") {
      options.useGit = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (!arg.startsWith("-")) {
      options.inputs.push(arg);
    }
  }

  return options;
};

const readGitChangedFiles = (rootDir: string): string[] => {
  const tracked = execFileSync("git", ["diff", "--name-only", "HEAD"], {
    cwd: rootDir,
    encoding: "utf8",
  })
    .split(/\r?\n/)
    .filter(Boolean);

  const untracked = execFileSync(
    "git",
    ["ls-files", "--others", "--exclude-standard"],
    {
      cwd: rootDir,
      encoding: "utf8",
    }
  )
    .split(/\r?\n/)
    .filter(Boolean);

  return [...new Set([...tracked, ...untracked])].sort();
};

const formatSummary = (result: TestTargetResult): string => {
  const lines: string[] = [];
  lines.push(`Inputs (${result.inputs.length}): ${result.inputs.join(", ")}`);

  if (result.unitTests.length === 0) {
    lines.push("Unit tests (0): none matched");
  } else {
    lines.push(`Unit tests (${result.unitTests.length}):`);
    const displayed = result.unitTests.slice(0, MAX_DISPLAYED_UNIT_TESTS);
    for (const testPath of displayed) {
      lines.push(`  - ${testPath}`);
    }
    if (result.unitTests.length > MAX_DISPLAYED_UNIT_TESTS) {
      lines.push(
        `  ... and ${result.unitTests.length - MAX_DISPLAYED_UNIT_TESTS} more`
      );
    }
  }

  if (result.e2eTags.length > 0) {
    lines.push(
      `E2E tags (${result.e2eTags.length}): ${result.e2eTags.join(" ")} (${result.e2eSpecs.length} spec(s))`
    );
  } else {
    lines.push("E2E tags (0): none matched");
  }

  if (result.commands.unit) {
    lines.push(`Unit command: ${result.commands.unit}`);
  }
  if (result.commands.e2e) {
    lines.push(`E2E command:  ${result.commands.e2e}`);
  }

  return `${lines.join("\n")}\n`;
};

const main = (): void => {
  const rootDir = resolve(import.meta.dir, "../..");
  const options = parseArgs(process.argv.slice(2));
  const rawInputs = [...options.inputs];

  if (options.useGit) {
    rawInputs.push(...readGitChangedFiles(rootDir));
  }

  if (rawInputs.length === 0) {
    process.stderr.write(
      "Usage: bun run test:for <file...> [--run] [--git] [--json]\n"
    );
    process.exit(1);
  }

  const result = resolveTestTargets(rawInputs, rootDir);

  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(formatSummary(result));
  }

  if (options.run) {
    if (result.unitTests.length === 0) {
      process.stdout.write("No unit tests to run.\n");
      process.exit(0);
    }
    const child = spawnSync("bun", ["test", ...result.unitTests], {
      cwd: rootDir,
      stdio: "inherit",
    });
    process.exit(child.status ?? 1);
  }
};

main();
