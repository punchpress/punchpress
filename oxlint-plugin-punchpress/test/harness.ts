import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const pluginRoot = join(import.meta.dir, "..");
const pluginEntry = join(pluginRoot, "index.ts");
const oxlintBin = join(process.cwd(), "node_modules/oxlint/bin/oxlint");

export interface RuleHarnessOptions {
  readonly filename?: string;
  readonly files?: Readonly<Record<string, string>>;
}

const lintSource = (
  ruleName: string,
  source: string,
  options: RuleHarnessOptions
): { output: string; status: number | null } => {
  const directory = mkdtempSync(join(tmpdir(), "punchpress-oxlint-"));
  try {
    const filename = options.filename ?? "fixture.ts";
    const sourcePath = join(directory, filename);
    mkdirSync(dirname(sourcePath), { recursive: true });
    writeFileSync(sourcePath, source);

    for (const [path, contents] of Object.entries(options.files ?? {})) {
      if (path === filename) {
        continue;
      }
      const fullPath = join(directory, path);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, contents);
    }

    const configPath = join(directory, "oxlint.config.json");
    writeFileSync(
      configPath,
      JSON.stringify({
        jsPlugins: [
          {
            name: "punchpress",
            specifier: pluginEntry,
          },
        ],
        rules: { [ruleName]: "error" },
      })
    );

    const result = spawnSync(
      process.execPath,
      [oxlintBin, "--config", configPath, "--format", "unix", sourcePath],
      {
        cwd: directory,
        encoding: "utf8",
      }
    );

    return {
      output: `${result.stdout}\n${result.stderr}`,
      status: result.status,
    };
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
};

export const createRuleHarness = (
  ruleName: string,
  defaultOptions: RuleHarnessOptions = {}
) => {
  const diagnostic = `${ruleName.replace("/", "(")})`;
  return {
    invalid(name: string, source: string, options: RuleHarnessOptions = {}) {
      test(name, () => {
        // oxlint-disable-next-line landmines/no-cold-start-in-test -- rule test harness intentionally spawns oxlint per fixture
        const result = lintSource(ruleName, source, {
          ...defaultOptions,
          ...options,
        });
        expect(result.status, result.output).not.toBe(0);
        expect(result.output).toContain(diagnostic);
      });
    },
    valid(name: string, source: string, options: RuleHarnessOptions = {}) {
      test(name, () => {
        // oxlint-disable-next-line landmines/no-cold-start-in-test -- rule test harness intentionally spawns oxlint per fixture
        const result = lintSource(ruleName, source, {
          ...defaultOptions,
          ...options,
        });
        expect(result.status, result.output).toBe(0);
        expect(result.output).not.toContain(diagnostic);
      });
    },
  };
};
