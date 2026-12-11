import { afterEach, describe, expect, mock, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

mock.module("electron", () => ({
  app: { getPath: () => os.tmpdir() },
}));

const { createDocumentOpeningController, extractOpenDocumentPathsFromArgv } =
  await import("./document-opening");

let tempDir = "";

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

describe("document opening from Finder and argv", () => {
  test("accepts SVG documents and PNG/JPG images, ignores everything else", () => {
    expect(
      extractOpenDocumentPathsFromArgv([
        "/tmp/a.svg",
        "/tmp/b.PNG",
        "/tmp/c.jpeg",
        "/tmp/legacy.punch",
        "/tmp/notes.txt",
        "--inspect",
      ])
    ).toEqual(["/tmp/a.svg", "/tmp/b.PNG", "/tmp/c.jpeg"]);
  });

  test("sends an opened image to the renderer without touching recents", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-open-"));
    const imagePath = path.join(tempDir, "proud-aunt.jpg");
    await writeFile(imagePath, new Uint8Array([255, 216, 255]));
    const emitOpenedDocument = mock(() => undefined);
    const installApplicationMenu = mock(async () => undefined);
    const controller = createDocumentOpeningController({
      emitOpenedDocument,
      emitRecentDocumentsChanged: () => undefined,
      ensureMainWindow: () => undefined,
      focusMainWindow: () => undefined,
      installApplicationMenu,
      isAppReady: () => true,
      isRendererReady: () => true,
    });

    controller.enqueueOpenDocumentPath(imagePath);
    await controller.flushPendingOpenDocumentPaths();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(emitOpenedDocument).toHaveBeenCalledTimes(1);
    expect(emitOpenedDocument.mock.calls[0][0]).toMatchObject({
      fileHandle: null,
      fileName: "proud-aunt.jpg",
      kind: "image",
      mimeType: "image/jpeg",
    });
    expect(installApplicationMenu).not.toHaveBeenCalled();
  });
});
