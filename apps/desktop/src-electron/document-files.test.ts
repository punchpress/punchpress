import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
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

  void mock.module("./recent-documents.js", () => ({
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
        "document:choose-export-directory",
        "document:choose-save-path",
        "document:open",
        "document:open-folder",
        "document:open-recent",
        "document:open-svg",
        "document:save",
        "document:save-folder",
        "document:write-export-batch",
        "document:write-saved-file",
      ].sort()
    );

    const openedDocument = await handlers.get("document:open")?.();

    expect(showOpenDialogMock).toHaveBeenCalledWith(
      { id: "focused-window" },
      expect.objectContaining({
        filters: [
          {
            extensions: ["design", "svg", "png", "jpg", "jpeg"],
            name: "Designs, SVG documents and images",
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

  test("a failed design write preserves the last saved file", async () => {
    tempDir = await createTempDir();
    const fileHandle = path.join(tempDir, "draft.design");
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers();
    await writeFile(fileHandle, new Uint8Array([80, 75, 3, 4]));
    await expect(
      handlers.get("document:save")?.({}, { fileHandle, contents: "<svg/>" })
    ).rejects.toThrow("binary design");
    expect([...(await readFile(fileHandle))]).toEqual([80, 75, 3, 4]);
    expect(rememberRecentDocumentMock).not.toHaveBeenCalled();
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

  test("exports a batch to one folder without changing existing entries", async () => {
    tempDir = await createTempDir();
    nextOpenDialogResult = { canceled: false, filePaths: [tempDir] };
    const occupiedFile = path.join(tempDir, "art.png");
    await writeFile(occupiedFile, "existing");
    await mkdir(path.join(tempDir, "art (2).png"));
    await symlink(occupiedFile, path.join(tempDir, "art (3).png"));

    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers({
      onRecentDocumentsChanged: recentDocumentsChanged,
    });

    const directory = await handlers.get("document:choose-export-directory")?.(
      {},
      ["art.png", "art.svg"]
    );
    expect(directory).toBe(tempDir);

    const result = await handlers.get("document:write-export-batch")?.(
      {},
      {
        directory,
        files: [
          {
            contents: new Uint8Array([137, 80, 78, 71]).buffer,
            fileName: "art.png",
          },
          {
            contents: new TextEncoder().encode("<svg/>").buffer,
            fileName: "art.svg",
          },
        ],
      }
    );

    expect(result).toBe(true);
    expect(showOpenDialogMock).toHaveBeenCalledTimes(1);
    expect(showOpenDialogMock).toHaveBeenCalledWith(
      { id: "focused-window" },
      expect.objectContaining({
        properties: ["openDirectory", "createDirectory"],
      })
    );
    expect(await readFile(occupiedFile, "utf8")).toBe("existing");
    expect([...(await readFile(path.join(tempDir, "art (4).png")))]).toEqual([
      137, 80, 78, 71,
    ]);
    expect(await readFile(path.join(tempDir, "art.svg"), "utf8")).toBe(
      "<svg/>"
    );
    expect(rememberRecentDocumentMock).not.toHaveBeenCalled();
    expect(recentDocumentsChanged).not.toHaveBeenCalled();
  });

  test("cancelling the export folder picker leaves the folder empty", async () => {
    tempDir = await createTempDir();
    nextOpenDialogResult = { canceled: true, filePaths: [tempDir] };
    const { registerDocumentFileHandlers } = await importDocumentFiles();
    registerDocumentFileHandlers();

    const result = await handlers.get("document:choose-export-directory")?.(
      {},
      ["art.png"]
    );

    expect(result).toBeNull();
    await expect(readFile(path.join(tempDir, "art.png"))).rejects.toThrow();
  });

  test.each([
    "../art.png",
    "..\\art.png",
    "/art.png",
    "art.png:alternate",
    "NUL.png",
  ])(
    "rejects unsafe export filename %s before opening the folder picker",
    async (fileName) => {
      const { registerDocumentFileHandlers } = await importDocumentFiles();
      registerDocumentFileHandlers();

      await expect(
        handlers.get("document:choose-export-directory")?.({}, [fileName])
      ).rejects.toThrow("Invalid export files.");
      expect(showOpenDialogMock).not.toHaveBeenCalled();
    }
  );

  test.each(["svg", "design"])(
    "a .%s written through Save As joins recents",
    async (format) => {
      tempDir = await createTempDir();
      const pickedPath = path.join(tempDir, "design." + format);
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
        { defaultBaseName: "design", formats: [format, "png"] }
      );
      await handlers.get("document:write-saved-file")?.(
        {},
        { contents: new Uint8Array([1, 2]).buffer, filePath: pickedPath }
      );

      expect([...(await readFile(pickedPath))]).toEqual([1, 2]);
      expect(rememberRecentDocumentMock).toHaveBeenCalledWith(pickedPath);
      expect(recentDocumentsChanged).toHaveBeenCalled();
    }
  );
});
