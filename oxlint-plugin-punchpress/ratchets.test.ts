import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { measureRepoRatchets } from "./measure-ratchets.ts";
import type { RatchetConfig } from "./ratchets.ts";

const pluginRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(pluginRoot, "..");
const ratchetsPath = join(pluginRoot, "ratchets.json");

const checkSection = (
  sectionName: keyof RatchetConfig,
  recorded: Readonly<Record<string, number>>,
  measured: Readonly<Record<string, number>>
): string[] => {
  const issues: string[] = [];

  for (const [file, ceiling] of Object.entries(recorded)) {
    if (!existsSync(join(repoRoot, file))) {
      issues.push(
        `${sectionName}: ${file} no longer exists on disk — remove its ratchet entry.`
      );
      continue;
    }

    const actual = measured[file] ?? 0;
    if (actual === 0) {
      issues.push(
        `${sectionName}: ${file} now has 0 occurrences — remove its stale ceiling of ${ceiling}.`
      );
    } else if (actual < ceiling) {
      issues.push(
        `${sectionName}: ${file} dropped to ${actual} — lower its ceiling from ${ceiling} to ${actual}.`
      );
    } else if (actual > ceiling) {
      issues.push(
        `${sectionName}: ${file} grew to ${actual} (ceiling ${ceiling}).`
      );
    }
  }

  for (const [file, actual] of Object.entries(measured)) {
    if (!(file in recorded)) {
      issues.push(
        `${sectionName}: ${file} has ${actual} unratcheted occurrence(s).`
      );
    }
  }

  return issues;
};

describe("ratchets.json self-check", () => {
  let recorded: RatchetConfig;
  let measured: RatchetConfig;

  beforeAll(() => {
    recorded = JSON.parse(readFileSync(ratchetsPath, "utf8")) as RatchetConfig;
    measured = measureRepoRatchets();
  });

  test("paperInComponents ceilings exist and match exact counts", () => {
    expect(
      checkSection(
        "paperInComponents",
        recorded.paperInComponents,
        measured.paperInComponents
      )
    ).toEqual([]);
  });

  test("useEffectInComponents ceilings exist and match exact counts", () => {
    expect(
      checkSection(
        "useEffectInComponents",
        recorded.useEffectInComponents,
        measured.useEffectInComponents
      )
    ).toEqual([]);
  });

  test("noComments ceilings exist and match exact counts", () => {
    expect(
      checkSection("noComments", recorded.noComments, measured.noComments)
    ).toEqual([]);
  });
});
