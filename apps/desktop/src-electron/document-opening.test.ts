import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mockElectronModule } from "./test-electron-mock";

const loadDocumentOpening = async () => {
  mockElectronModule({
    app: {
      addRecentDocument: () => undefined,
      clearRecentDocuments: () => undefined,
      getPath: () => os.tmpdir(),
    },
  });
  const realRecentDocuments = await import(
    `./recent-documents.ts?real=${crypto.randomUUID()}`
  );
  void mock.module("./recent-documents.js", () => realRecentDocuments);
  return import(`./document-opening.ts?test=${crypto.randomUUID()}`);
};

let createDocumentOpeningController: Awaited<
  ReturnType<typeof loadDocumentOpening>
>["createDocumentOpeningController"];
let extractOpenDocumentPathsFromArgv: Awaited<
  ReturnType<typeof loadDocumentOpening>
>["extractOpenDocumentPathsFromArgv"];

let tempDir = "";

beforeEach(async () => {
  ({ createDocumentOpeningController, extractOpenDocumentPathsFromArgv } =
    await loadDocumentOpening());
});

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

describe("document opening from Finder, CLI argv, and punchpress:// links", () => {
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

  test("sends a single opened image to the renderer without touching recents", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-open-"));
    const imagePath = path.join(tempDir, "sample.jpg");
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

    expect(emitOpenedDocument).toHaveBeenCalledTimes(1);
    expect(emitOpenedDocument.mock.calls[0][0]).toMatchObject({
      fileHandle: null,
      fileName: "sample.jpg",
      kind: "image",
      mimeType: "image/jpeg",
    });
    expect(installApplicationMenu).not.toHaveBeenCalled();
  });

  test("coalesces rapid open-file events into a single multi-file payload with sibling assets and fonts", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-multi-open-"));
    const svgPath = path.join(tempDir, "poster.svg");
    const pngPath = path.join(tempDir, "photo.png");
    await mkdir(path.join(tempDir, "assets"));
    await mkdir(path.join(tempDir, "fonts"));
    await writeFile(
      svgPath,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"/>',
      "utf8"
    );
    await writeFile(pngPath, new Uint8Array([137, 80, 78, 71]));
    await writeFile(
      path.join(tempDir, "assets", "abc.png"),
      new Uint8Array([1, 2, 3])
    );
    await writeFile(
      path.join(tempDir, "fonts", "custom.otf"),
      new Uint8Array([0x4f, 0x54, 0x54, 0x4f])
    );

    let resolveOpened: (() => void) | undefined;
    const opened = new Promise<void>((resolve) => {
      resolveOpened = resolve;
    });
    const emitOpenedDocument = mock(() => {
      resolveOpened?.();
    });
    const controller = createDocumentOpeningController({
      emitOpenedDocument,
      emitRecentDocumentsChanged: () => undefined,
      ensureMainWindow: () => undefined,
      focusMainWindow: () => undefined,
      installApplicationMenu: async () => undefined,
      isAppReady: () => true,
      isRendererReady: () => true,
      openFileBatchDelayMs: 15,
    });

    controller.enqueueOpenDocumentPath(svgPath);
    controller.enqueueOpenDocumentPath(pngPath);

    await opened;

    expect(emitOpenedDocument).toHaveBeenCalledTimes(1);
    const payload = emitOpenedDocument.mock.calls[0][0] as any;
    expect(payload.kind).toBe("multi-file");
    expect(payload.files).toHaveLength(2);
    expect(payload.files[0]).toMatchObject({
      kind: "svg",
      name: "poster.svg",
    });
    expect(Object.keys(payload.files[0].assets)).toEqual(["assets/abc.png"]);
    expect(payload.files[0].fonts).toHaveLength(1);
    expect(payload.files[0].fonts[0].relativePath).toBe("fonts/custom.otf");
    expect(payload.files[1]).toMatchObject({
      kind: "image",
      mimeType: "image/png",
      name: "photo.png",
    });
  });

  test("opens punchpress://open?path=... for multiple files onto one canvas and reports errors on invalid paths", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-deeplink-"));
    const svgPath = path.join(tempDir, "a.svg");
    const pngPath = path.join(tempDir, "b.png");
    await writeFile(
      svgPath,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"/>',
      "utf8"
    );
    await writeFile(pngPath, new Uint8Array([137, 80, 78, 71]));

    let hasEmitted = false;
    let resolveFlushDone: (() => void) | undefined;
    const flushDone = new Promise<void>((resolve) => {
      resolveFlushDone = resolve;
    });
    let resolveError: (() => void) | undefined;
    const reportedError = new Promise<void>((resolve) => {
      resolveError = resolve;
    });
    const emitOpenedDocument = mock(() => {
      hasEmitted = true;
    });
    const reportOpenError = mock(() => {
      resolveError?.();
    });
    const controller = createDocumentOpeningController({
      emitOpenedDocument,
      emitRecentDocumentsChanged: () => undefined,
      ensureMainWindow: () => undefined,
      focusMainWindow: () => undefined,
      installApplicationMenu: async () => undefined,
      isAppReady: () => true,
      isRendererReady: () => {
        if (hasEmitted) {
          resolveFlushDone?.();
        }
        return true;
      },
      reportOpenError,
    });

    const multiLink = `punchpress://open?path=${encodeURIComponent(svgPath)}&path=${encodeURIComponent(pngPath)}`;
    controller.enqueueOpenLink(multiLink);
    await flushDone;

    expect(reportOpenError).not.toHaveBeenCalled();
    expect(emitOpenedDocument).toHaveBeenCalledTimes(1);
    expect((emitOpenedDocument.mock.calls[0][0] as any).kind).toBe(
      "multi-file"
    );

    const missingLink = `punchpress://open?path=${encodeURIComponent(path.join(tempDir, "nope.svg"))}`;
    controller.enqueueOpenLink(missingLink);
    await reportedError;

    expect(reportOpenError).toHaveBeenCalledTimes(1);
    expect(reportOpenError.mock.calls[0][0]).toContain("does not exist");
    expect(emitOpenedDocument).toHaveBeenCalledTimes(1);
  });
});
