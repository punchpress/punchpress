import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mockElectronModule } from "./test-electron-mock";

const handlers = new Map<string, (...args: unknown[]) => Promise<unknown>>();
const recentDocumentsChanged = mock(() => undefined);
const clearRecentDocumentsMock = mock(async () => undefined);
const getFocusedWindowMock = mock(() => ({ id: "focused-window" }));
const getAllWindowsMock = mock(() => [{ id: "fallback-window" }]);
const DEFAULT_OPEN_DIALOG_RESULT = {
  canceled: false,
  filePaths: ["/tmp/from-dialog.svg"],
};
const DEFAULT_SAVE_DIALOG_RESULT = {
  canceled: false,
  filePath: "/tmp/saved-file.svg",
};

let nextOpenDialogResult = DEFAULT_OPEN_DIALOG_RESULT;
let nextSaveDialogResult = DEFAULT_SAVE_DIALOG_RESULT;
let nextOpenRecentDocumentImpl:
  | ((filePath: string) => Promise<unknown>)
  | null = null;

const showOpenDialogMock = mock(async () => nextOpenDialogResult);
const showSaveDialogMock = mock(async () => nextSaveDialogResult);
const handleMock = mock(
  (channel: string, handler: (...args: unknown[]) => Promise<unknown>) => {
    handlers.set(channel, handler);
  }
);
const getPathMock = mock((key: string) =>
  key === "documents" ? "/Users/test/Documents" : "/tmp"
);
const readDocumentAtPathMock = mock(async (filePath: string) => ({
  contents: `loaded:${filePath}`,
  fileHandle: filePath,
  fileName: filePath.split("/").at(-1) || "document.svg",
}));
const rememberRecentDocumentMock = mock((_filePath: string) => undefined);
const openRecentDocumentMock = mock(async (filePath: string) => {
  if (nextOpenRecentDocumentImpl) {
    const impl = nextOpenRecentDocumentImpl;
    nextOpenRecentDocumentImpl = null;
    return await impl(filePath);
  }
  return {
    contents: `recent:${filePath}`,
    fileHandle: filePath,
    fileName: filePath.split("/").at(-1) || "document.svg",
  };
});
const getRecentDocumentsMock = mock(async () => [
  {
    fileName: "alpha.svg",
    filePath: "/tmp/alpha.svg",
    lastOpenedAt: "2026-03-12T11:00:00.000Z",
  },
]);

const registerMocks = () => {
  mockElectronModule({
    BrowserWindow: {
      getAllWindows: getAllWindowsMock,
      getFocusedWindow: getFocusedWindowMock,
    },
    app: {
      getPath: getPathMock,
    },
    dialog: {
      showOpenDialog: showOpenDialogMock,
      showSaveDialog: showSaveDialogMock,
    },
    ipcMain: {
      handle: handleMock,
    },
  });

  mock.module("./recent-documents.js", () => ({
    clearRecentDocuments: clearRecentDocumentsMock,
    getRecentDocuments: getRecentDocumentsMock,
    readRecentPreview: async () => null,
    openDocumentAtPath: readDocumentAtPathMock,
    openRecentDocument: openRecentDocumentMock,
    readDocumentAtPath: readDocumentAtPathMock,
    rememberRecentDocument: rememberRecentDocumentMock,
  }));
};

const importDocumentFiles = () => {
  return import(`./document-files.ts?test=${crypto.randomUUID()}`);
};

const createTempDir = () =>
  mkdtemp(path.join(os.tmpdir(), "punchpress-doc-files-"));

describe("registerDocumentFileHandlers", () => {
  let tempDir = "";

  beforeEach(() => {
    registerMocks();
    handlers.clear();
    nextOpenDialogResult = DEFAULT_OPEN_DIALOG_RESULT;
    nextSaveDialogResult = DEFAULT_SAVE_DIALOG_RESULT;
    nextOpenRecentDocumentImpl = null;
    recentDocumentsChanged.mockClear();
    getFocusedWindowMock.mockClear();
    getAllWindowsMock.mockClear();
    showOpenDialogMock.mockClear();
    showSaveDialogMock.mockClear();
    handleMock.mockClear();
    getPathMock.mockClear();
    clearRecentDocumentsMock.mockClear();
    readDocumentAtPathMock.mockClear();
    rememberRecentDocumentMock.mockClear();
    openRecentDocumentMock.mockClear();
    getRecentDocumentsMock.mockClear();
  });

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { force: true, recursive: true });
      tempDir = "";
    }
  });

  test("registers the file IPC handlers and opens documents through Electron", async () => {
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    expect([...handlers.keys()].sort()).toEqual(
      [
        "document:clear-recent-documents",
        "document:get-recent-documents",
        "document:get-recent-preview",
        "document:choose-save-path",
        "document:open",
        "document:open-folder",
        "document:open-recent",
        "document:open-svg",
        "document:save",
        "document:save-folder",
        "document:write-saved-file",
      ].sort()
    );

    const openedDocument = await handlers.get("document:open")?.();

    expect(showOpenDialogMock).toHaveBeenCalledWith(
      { id: "focused-window" },
      expect.objectContaining({
        filters: [
          {
            extensions: ["svg", "png", "jpg", "jpeg"],
            name: "SVG documents and images",
          },
        ],
        properties: ["openFile", "multiSelections"],
      })
    );
    expect(readDocumentAtPathMock).toHaveBeenCalledWith("/tmp/from-dialog.svg");
    expect(rememberRecentDocumentMock).toHaveBeenCalledWith(
      "/tmp/from-dialog.svg"
    );
    expect(recentDocumentsChanged).toHaveBeenCalledTimes(1);
    expect(openedDocument).toEqual({
      contents: "loaded:/tmp/from-dialog.svg",
      fileHandle: "/tmp/from-dialog.svg",
      fileName: "from-dialog.svg",
    });
  });

  test("opens a PNG from the dialog as an untitled image without updating recents", async () => {
    tempDir = await createTempDir();
    const imagePath = path.join(tempDir, "proud-aunt.png");
    await writeFile(imagePath, new Uint8Array([137, 80, 78, 71]));
    nextOpenDialogResult = {
      canceled: false,
      filePaths: [imagePath],
    };

    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    const opened = await handlers.get("document:open")?.();

    expect(opened).toMatchObject({
      fileHandle: null,
      fileName: "proud-aunt.png",
      kind: "image",
      mimeType: "image/png",
    });
    expect(new Uint8Array(opened.contents)).toEqual(
      new Uint8Array([137, 80, 78, 71])
    );
    expect(readDocumentAtPathMock).not.toHaveBeenCalled();
    expect(rememberRecentDocumentMock).not.toHaveBeenCalled();
    expect(recentDocumentsChanged).not.toHaveBeenCalled();
  });

  test("opens multiple selected files from the dialog as a single multi-file payload", async () => {
    tempDir = await createTempDir();
    const svgPath = path.join(tempDir, "poster.svg");
    const pngPath = path.join(tempDir, "photo.png");
    await writeFile(
      svgPath,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"/>',
      "utf8"
    );
    await writeFile(pngPath, new Uint8Array([137, 80, 78, 71]));
    nextOpenDialogResult = {
      canceled: false,
      filePaths: [svgPath, pngPath],
    };

    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    const opened = (await handlers.get("document:open")?.()) as any;

    expect(opened.kind).toBe("multi-file");
    expect(opened.files).toHaveLength(2);
    expect(opened.files[0]).toMatchObject({ kind: "svg", name: "poster.svg" });
    expect(opened.files[1]).toMatchObject({
      kind: "image",
      mimeType: "image/png",
      name: "photo.png",
    });
    expect(rememberRecentDocumentMock).not.toHaveBeenCalled();
  });

  test("opens svg artwork for import without updating recents", async () => {
    tempDir = await createTempDir();
    const svgPath = path.join(tempDir, "from-dialog.svg");
    await writeFile(svgPath, "<svg></svg>", "utf8");
    nextOpenDialogResult = {
      canceled: false,
      filePaths: [svgPath],
    };

    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    const openedDocument = await handlers.get("document:open-svg")?.();

    expect(showOpenDialogMock).toHaveBeenCalledWith(
      { id: "focused-window" },
      expect.objectContaining({
        filters: [
          {
            extensions: ["svg"],
            name: "SVG artwork",
          },
        ],
        properties: ["openFile"],
      })
    );
    expect(readDocumentAtPathMock).not.toHaveBeenCalled();
    expect(rememberRecentDocumentMock).not.toHaveBeenCalled();
    expect(recentDocumentsChanged).not.toHaveBeenCalled();
    expect(openedDocument).toEqual({
      contents: "<svg></svg>",
      fileHandle: svgPath,
      fileName: "from-dialog.svg",
    });
  });

  test("refreshes recent documents after open-recent even when nothing is returned", async () => {
    nextOpenRecentDocumentImpl = async () => null;

    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    const openedDocument = await handlers.get("document:open-recent")?.(
      {},
      "/tmp/missing.svg"
    );

    expect(openRecentDocumentMock).toHaveBeenCalledWith("/tmp/missing.svg");
    expect(recentDocumentsChanged).toHaveBeenCalledTimes(1);
    expect(openedDocument).toBeNull();
  });

  test("saves to an existing file handle without prompting and refreshes recents", async () => {
    tempDir = await createTempDir();
    const existingFilePath = path.join(tempDir, "existing.svg");
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    const result = await handlers.get("document:save")?.(
      {},
      {
        contents: "next document",
        defaultFileName: "ignored-default.svg",
        fileHandle: existingFilePath,
      }
    );
    const savedContents = await readFile(existingFilePath, "utf8");

    expect(showSaveDialogMock).not.toHaveBeenCalled();
    expect(savedContents).toBe("next document");
    expect(rememberRecentDocumentMock).toHaveBeenCalledWith(existingFilePath);
    expect(recentDocumentsChanged).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      canceled: false,
      fileHandle: existingFilePath,
      fileName: "existing.svg",
    });
  });

  test("returns recent documents through the IPC channel", async () => {
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers();

    const result = await handlers.get("document:get-recent-documents")?.();

    expect(getRecentDocumentsMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual([
      {
        fileName: "alpha.svg",
        filePath: "/tmp/alpha.svg",
        lastOpenedAt: "2026-03-12T11:00:00.000Z",
      },
    ]);
  });

  test("clears recent documents through the IPC channel", async () => {
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    await handlers.get("document:clear-recent-documents")?.();

    expect(clearRecentDocumentsMock).toHaveBeenCalledTimes(1);
    expect(recentDocumentsChanged).toHaveBeenCalledTimes(1);
  });

  test("uses the current document directory for save as prompts", async () => {
    tempDir = await createTempDir();
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers();

    await handlers.get("document:save")?.(
      {},
      {
        contents: "next document",
        defaultFileName: "save-as-target.svg",
        directoryPath: path.join(tempDir, "existing.svg"),
        fileHandle: null,
      }
    );

    expect(showSaveDialogMock).toHaveBeenCalledWith(
      { id: "focused-window" },
      expect.objectContaining({
        defaultPath: path.join(tempDir, "save-as-target.svg"),
      })
    );
  });
  test("save as lists every format and reports the one picked", async () => {
    tempDir = await createTempDir();
    const pickedPath = path.join(tempDir, "proud-aunt.jpg");
    nextSaveDialogResult = {
      canceled: false,
      filePath: pickedPath,
    };
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers();

    const target = await handlers.get("document:choose-save-path")?.(
      {},
      { defaultBaseName: "proud-aunt", formats: ["svg", "png", "jpg"] }
    );

    expect(showSaveDialogMock).toHaveBeenCalledWith(
      { id: "focused-window" },
      expect.objectContaining({
        filters: [
          { extensions: ["svg"], name: "PunchPress SVG" },
          { extensions: ["png"], name: "PNG image" },
          { extensions: ["jpg", "jpeg"], name: "JPEG image" },
        ],
      })
    );
    expect(target).toEqual({
      fileName: "proud-aunt.jpg",
      filePath: pickedPath,
      format: "jpg",
    });
  });

  test("a name without a listed extension gets the first format's", async () => {
    tempDir = await createTempDir();
    nextSaveDialogResult = {
      canceled: false,
      filePath: path.join(tempDir, "untitled"),
    };
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers();

    const target = await handlers.get("document:choose-save-path")?.(
      {},
      { defaultBaseName: "untitled", formats: ["png", "jpg", "svg"] }
    );

    expect(target).toEqual({
      fileName: "untitled.png",
      filePath: path.join(tempDir, "untitled.png"),
      format: "png",
    });
  });

  test("writes only to a path the save dialog returned, once", async () => {
    tempDir = await createTempDir();
    const pickedPath = path.join(tempDir, "art.png");
    nextSaveDialogResult = {
      canceled: false,
      filePath: pickedPath,
    };
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });
    const write = handlers.get("document:write-saved-file");
    const bytes = new Uint8Array([137, 80, 78, 71]).buffer;

    await expect(
      write?.({}, { contents: bytes, filePath: pickedPath })
    ).rejects.toThrow();

    await handlers.get("document:choose-save-path")?.(
      {},
      { defaultBaseName: "art", formats: ["png"] }
    );
    await write?.({}, { contents: bytes, filePath: pickedPath });

    expect([...(await readFile(pickedPath))]).toEqual([137, 80, 78, 71]);
    expect(rememberRecentDocumentMock).not.toHaveBeenCalled();
    await expect(
      write?.({}, { contents: bytes, filePath: pickedPath })
    ).rejects.toThrow();
  });

  test("an .svg written through save as joins recents", async () => {
    tempDir = await createTempDir();
    const pickedPath = path.join(tempDir, "design.svg");
    nextSaveDialogResult = {
      canceled: false,
      filePath: pickedPath,
    };
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    await handlers.get("document:choose-save-path")?.(
      {},
      { defaultBaseName: "design", formats: ["svg", "png"] }
    );
    await handlers.get("document:write-saved-file")?.(
      {},
      { contents: new Uint8Array([1, 2]).buffer, filePath: pickedPath }
    );

    expect(rememberRecentDocumentMock).toHaveBeenCalledWith(pickedPath);
    expect(recentDocumentsChanged).toHaveBeenCalled();
  });
});
