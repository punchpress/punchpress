import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  copyFile,
  mkdtemp,
  readdir,
  readFile,
  rm,
  utimes,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import opentype from "opentype.js";
import { readSfntFontMetadata } from "./sfnt-name-table";
import { mockElectronModule } from "./test-electron-mock";

let tempDir = "";

const importLocalFonts = () => {
  return import(`./local-fonts.ts?test=${crypto.randomUUID()}`);
};

const findSampleSystemFonts = async (limit = 10) => {
  const candidates = ["/usr/share/fonts", "/System/Library/Fonts/Supplemental"];

  for (const dir of candidates) {
    try {
      const entries = await readdir(dir, {
        recursive: true,
        withFileTypes: true,
      });
      const files = entries
        .filter((entry) => entry.isFile() && /\.(?:otf|ttf)$/i.test(entry.name))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .sort()
        .slice(0, limit);

      if (files.length > 0) {
        return files;
      }
    } catch {
      continue;
    }
  }

  return [];
};

const findReadableSystemFonts = async (count: number) => {
  const readable: string[] = [];

  for (const fontPath of await findSampleSystemFonts(
    Number.POSITIVE_INFINITY
  )) {
    if (readable.length === count) break;
    const metadata = await readWithOpentype(fontPath).catch(() => null);
    if (metadata?.postscriptName) readable.push(fontPath);
  }

  return readable;
};

const readWithOpentype = async (filePath: string) => {
  const bytes = await readFile(filePath);
  const font = opentype.parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  );
  const pick = (record?: Record<string, string>, fallback = "") =>
    record?.en ||
    record?.["en-US"] ||
    Object.values(record || {}).find((value) => typeof value === "string") ||
    fallback;
  const family = pick(font.names.fontFamily).trim();
  const fullName = pick(font.names.fullName, family).trim();
  const postscriptName = pick(font.names.postScriptName, fullName).trim();
  const style = pick(font.names.fontSubfamily, "Regular").trim();

  return { family, fullName, postscriptName, style };
};

beforeEach(() => {
  mockElectronModule({
    app: { getPath: () => tempDir || "/tmp" },
    ipcMain: { handle: () => undefined },
  });
});

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

describe("desktop local font indexing", () => {
  test("SFNT name-table reader matches opentype.js metadata on real system fonts", async () => {
    const sampleFonts = await findSampleSystemFonts(12);
    expect(sampleFonts.length).toBeGreaterThan(0);

    const comparisons: Array<{
      actual: Awaited<ReturnType<typeof readSfntFontMetadata>>;
      expected: {
        kind: "ok";
        metadata: Awaited<ReturnType<typeof readWithOpentype>>;
      };
    }> = [];

    for (const fontPath of sampleFonts) {
      let expected: Awaited<ReturnType<typeof readWithOpentype>>;
      try {
        expected = await readWithOpentype(fontPath);
      } catch {
        continue;
      }

      const fast = await readSfntFontMetadata(fontPath);
      comparisons.push({
        actual: fast,
        expected: { kind: "ok", metadata: expected },
      });
    }

    expect(comparisons.length).toBeGreaterThan(0);
    expect(comparisons.map((item) => item.actual)).toEqual(
      comparisons.map((item) => item.expected)
    );
  });

  test("rejects corrupted or non-font files quickly without throwing", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-fonts-"));
    const invalidPath = path.join(tempDir, "broken.ttf");
    await writeFile(invalidPath, "not a real font file", "utf8");

    expect(await readSfntFontMetadata(invalidPath)).toEqual({
      kind: "invalid",
    });
  });

  test("indexes directories concurrently and reuses persisted disk cache across runs", async () => {
    const sampleFonts = await findReadableSystemFonts(2);
    expect(sampleFonts).toHaveLength(2);

    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-font-cache-"));
    const fontDir = path.join(tempDir, "fonts");
    const cachePath = path.join(tempDir, "local-font-index-v1.json");
    const copiedPath = path.join(fontDir, path.basename(sampleFonts[0]));

    await rm(fontDir, { force: true, recursive: true });
    await Bun.write(copiedPath, await readFile(sampleFonts[0]));

    const { buildFontIndexFromDirectories } = await importLocalFonts();

    const firstIndex = await buildFontIndexFromDirectories(
      [fontDir],
      cachePath
    );
    expect(firstIndex.size).toBe(1);

    const persisted = JSON.parse(await readFile(cachePath, "utf8")) as {
      entries: Record<string, { font: { id: string } | null }>;
      version: number;
    };
    expect(persisted.version).toBe(1);
    expect(Object.keys(persisted.entries)).toEqual([copiedPath]);

    const secondIndex = await buildFontIndexFromDirectories(
      [fontDir],
      cachePath
    );
    expect([...secondIndex.values()]).toEqual([...firstIndex.values()]);

    await copyFile(sampleFonts[1], copiedPath);
    const nextTime = new Date(Date.now() + 10_000);
    await utimes(copiedPath, nextTime, nextTime);
    const thirdIndex = await buildFontIndexFromDirectories(
      [fontDir],
      cachePath
    );
    const expectedUpdated = await readWithOpentype(sampleFonts[1]);
    expect(thirdIndex.size).toBe(1);
    expect([...thirdIndex.values()][0]?.postscriptName).toBe(
      expectedUpdated.postscriptName
    );
  });
});
