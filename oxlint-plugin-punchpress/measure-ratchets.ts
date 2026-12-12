import { spawnSync } from "node:child_process";
import {
  closeSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { RatchetConfig } from "./ratchets.ts";

const pluginRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(pluginRoot, "..");
const pluginEntry = join(pluginRoot, "index.ts");
const oxlintBin = join(repoRoot, "node_modules/oxlint/bin/oxlint");

interface OxlintDiagnostic {
  code?: string;
  filename?: string;
  message?: string;
}

const sortRecord = (
  entries: Map<string, number>
): Readonly<Record<string, number>> => {
  const sorted: Record<string, number> = {};
  for (const key of [...entries.keys()].sort()) {
    const value = entries.get(key);
    if (value !== undefined && value > 0) {
      sorted[key] = value;
    }
  }
  return sorted;
};

const extractCount = (message: string, pattern: RegExp): number => {
  const match = pattern.exec(message);
  return match?.[1] ? Number.parseInt(match[1], 10) : 0;
};

export const measureRepoRatchets = (): RatchetConfig => {
  const scratchDir = mkdtempSync(join(tmpdir(), "punchpress-ratchet-measure-"));
  try {
    const emptyRatchetsPath = join(scratchDir, "ratchets.json");
    writeFileSync(
      emptyRatchetsPath,
      JSON.stringify({
        noComments: {},
        paperInComponents: {},
        useEffectInComponents: {},
      })
    );

    const configPath = join(scratchDir, "oxlint.config.json");
    writeFileSync(
      configPath,
      JSON.stringify({
        ignorePatterns: [
          "**/node_modules",
          "**/dist",
          "**/build",
          "**/out",
          "**/apps/web/src/components/ui",
          "**/examples",
          "**/test-results",
          "**/playwright-report",
        ],
        jsPlugins: [
          {
            name: "punchpress",
            specifier: pluginEntry,
          },
        ],
        rules: {
          "punchpress/no-comments": "error",
          "punchpress/no-paper-in-components": "error",
          "punchpress/no-use-effect-in-components": "error",
        },
      })
    );

    const outputPath = join(scratchDir, "report.json");
    const outFd = openSync(outputPath, "w");
    let stderr = "";
    try {
      const result = spawnSync(
        process.execPath,
        [
          oxlintBin,
          "--config",
          configPath,
          "--format",
          "json",
          "packages",
          "apps",
        ],
        {
          cwd: repoRoot,
          encoding: "utf8",
          env: {
            ...process.env,
            PUNCHPRESS_RATCHETS_PATH: emptyRatchetsPath,
          },
          stdio: ["ignore", outFd, "pipe"],
        }
      );
      stderr = result.stderr ?? "";
    } finally {
      closeSync(outFd);
    }

    const rawOutput = readFileSync(outputPath, "utf8");
    if (!rawOutput.trim()) {
      throw new Error(`oxlint produced no output: ${stderr}`);
    }

    const parsed = JSON.parse(rawOutput) as {
      diagnostics?: OxlintDiagnostic[];
    };

    const paperInComponents = new Map<string, number>();
    const useEffectInComponents = new Map<string, number>();
    const noComments = new Map<string, number>();

    for (const diagnostic of parsed.diagnostics ?? []) {
      const filename = diagnostic.filename?.replaceAll("\\", "/");
      const message = diagnostic.message ?? "";
      if (
        !filename ||
        filename.startsWith("apps/web/src/components/ui/") ||
        filename.startsWith("examples/")
      ) {
        continue;
      }

      if (diagnostic.code === "punchpress(no-paper-in-components)") {
        const count = extractCount(message, /\((\d+) import\(s\),/u);
        if (count > 0) {
          paperInComponents.set(filename, count);
        }
      } else if (
        diagnostic.code === "punchpress(no-use-effect-in-components)"
      ) {
        const count = extractCount(message, /\((\d+) call\(s\),/u);
        if (count > 0) {
          useEffectInComponents.set(filename, count);
        }
      } else if (diagnostic.code === "punchpress(no-comments)") {
        const count = extractCount(message, /\((\d+) comment line\(s\),/u);
        if (count > 0) {
          noComments.set(filename, count);
        }
      }
    }

    return {
      noComments: sortRecord(noComments),
      paperInComponents: sortRecord(paperInComponents),
      useEffectInComponents: sortRecord(useEffectInComponents),
    };
  } finally {
    rmSync(scratchDir, { force: true, recursive: true });
  }
};
