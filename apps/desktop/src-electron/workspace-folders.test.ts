import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  readSiblingAssets,
  readSiblingProjectFonts,
  readWorkspaceFolderAtPath,
  writeWorkspaceFolderAtPath,
} from "./workspace-folders";

let tempDir = "";

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

describe("desktop workspace folders", () => {
  test("writes and reads punchpress.json, frame SVGs, assets/, and fonts/ on disk", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-workspace-"));
    const projectDir = path.join(tempDir, "my-tee-design");
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const otfBytes = new Uint8Array([0x4f, 0x54, 0x54, 0x4f, 0x00, 0x01]);
    const manifestJson = JSON.stringify({
      frames: [
        {
          background: "#ffffff",
          file: "front.svg",
          height: 1000,
          id: "f1",
          locked: false,
          name: "Front",
          width: 1000,
          x: 0,
          y: 0,
        },
      ],
      schema: "punchpress/workspace@1",
    });

    await writeWorkspaceFolderAtPath(projectDir, [
      { relativePath: "punchpress.json", text: manifestJson },
      {
        relativePath: "front.svg",
        text: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      },
      { bytes: pngBytes, relativePath: "assets/abc123.png" },
      { bytes: otfBytes, relativePath: "fonts/def456.otf" },
    ]);

    expect(
      (await stat(path.join(projectDir, "punchpress.json"))).isFile()
    ).toBe(true);
    expect(
      await readFile(path.join(projectDir, "front.svg"), "utf8")
    ).toContain("<svg");

    const opened = await readWorkspaceFolderAtPath(projectDir);
    expect(opened.folderName).toBe("my-tee-design");
    expect(opened.manifestJson).toBe(manifestJson);
    expect(opened.svgFilesByName["front.svg"]).toContain("<svg");
    expect(new Uint8Array(opened.assets["assets/abc123.png"])).toEqual(
      pngBytes
    );
    expect(opened.fonts).toHaveLength(1);
    expect(opened.fonts[0].relativePath).toBe("fonts/def456.otf");
    expect(new Uint8Array(opened.fonts[0].bytes)).toEqual(otfBytes);

    // Sibling scanners also work for standalone SVG opens beside ./fonts and ./assets
    const siblingFonts = await readSiblingProjectFonts(projectDir);
    const siblingAssets = await readSiblingAssets(projectDir);
    expect(siblingFonts).toHaveLength(1);
    expect(Object.keys(siblingAssets)).toEqual(["assets/abc123.png"]);
  });

  test("rejects path traversal entries when writing workspace folders", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-workspace-"));
    const projectDir = path.join(tempDir, "safe-dir");

    await expect(
      writeWorkspaceFolderAtPath(projectDir, [
        { relativePath: "../escape.txt", text: "nope" },
      ])
    ).rejects.toThrow("Invalid workspace file path");
  });
});
