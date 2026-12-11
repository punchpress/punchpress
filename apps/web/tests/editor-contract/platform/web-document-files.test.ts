import { afterEach, describe, expect, mock, test } from "bun:test";

const fileOpenMock = mock(() => {
  throw new Error("fileOpen should not be called in desktop tests.");
});
const fileSaveMock = mock(() => {
  throw new Error("fileSave should not be called in desktop tests.");
});

mock.module("browser-fs-access", () => ({
  fileOpen: fileOpenMock,
  fileSave: fileSaveMock,
}));

const restoreWindow = () => {
  Reflect.deleteProperty(globalThis, "window");
};

const importWebDocumentFiles = () => {
  return import(
    `../../../src/platform/web-document-files.ts?test=${crypto.randomUUID()}`
  );
};

afterEach(() => {
  fileOpenMock.mockClear();
  fileSaveMock.mockClear();
  restoreWindow();
});

describe("saveSvgDocumentFile", () => {
  test("writes over the current desktop file without asking", async () => {
    const saveDocumentMock = mock(async () => ({
      canceled: false,
      fileHandle: "/tmp/original-folder/original-design.svg",
      fileName: "original-design.svg",
    }));

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        electron: {
          documentFiles: {
            saveDocument: saveDocumentMock,
          },
        },
      },
    });

    const { saveSvgDocumentFile } = await importWebDocumentFiles();
    await saveSvgDocumentFile(
      '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      "original-design",
      "/tmp/original-folder/original-design.svg"
    );

    expect(saveDocumentMock).toHaveBeenCalledWith({
      contents: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      defaultFileName: "original-design.svg",
      directoryPath: "/tmp/original-folder/original-design.svg",
      fileHandle: "/tmp/original-folder/original-design.svg",
    });
    expect(fileSaveMock).not.toHaveBeenCalled();
  });
});

describe("getDocumentBaseName", () => {
  test("strips svg extensions when deriving the document name", async () => {
    const { getDocumentBaseName } = await importWebDocumentFiles();

    expect(getDocumentBaseName("imported-art.svg")).toBe("imported-art");
  });
});

describe("openDocumentFile", () => {
  test("opens SVG documents through the browser open dialog", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    fileOpenMock.mockResolvedValueOnce({
      handle: {
        kind: "file",
        name: "design.svg",
      },
      name: "design.svg",
      text: async () => '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    });

    const { openDocumentFile } = await importWebDocumentFiles();
    const result = await openDocumentFile();

    expect(fileOpenMock).toHaveBeenCalledWith({
      description: "SVG documents and images",
      excludeAcceptAllOption: true,
      extensions: [".svg", ".png", ".jpg", ".jpeg"],
      mimeTypes: ["image/svg+xml", "image/png", "image/jpeg"],
      multiple: true,
    });
    expect(result).toEqual({
      contents: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      fileHandle: {
        kind: "file",
        name: "design.svg",
      },
      fileName: "design.svg",
    });
  });

  test("opens multiple files through the browser open dialog as a multi-file payload", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    fileOpenMock.mockResolvedValueOnce([
      {
        name: "a.svg",
        text: async () => "<svg/>",
      },
      {
        arrayBuffer: async () => new Uint8Array([137, 80, 78, 71]).buffer,
        name: "b.png",
        type: "image/png",
      },
    ]);

    const { openDocumentFile } = await importWebDocumentFiles();
    const result = (await openDocumentFile()) as any;

    expect(result.kind).toBe("multi-file");
    expect(result.files).toHaveLength(2);
    expect(result.files[0]).toEqual({
      kind: "svg",
      name: "a.svg",
      text: "<svg/>",
    });
    expect(result.files[1]).toMatchObject({
      kind: "image",
      mimeType: "image/png",
      name: "b.png",
    });
  });
});

describe("openDocumentFile with images", () => {
  test("returns picked PNGs as images to open as new documents", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    const picked = { name: "proud-aunt.png", type: "image/png" };
    fileOpenMock.mockResolvedValueOnce(picked);

    const { openDocumentFile } = await importWebDocumentFiles();

    expect(await openDocumentFile()).toEqual({
      contents: picked,
      fileName: "proud-aunt.png",
      kind: "image",
    });
  });
});

describe("openSvgImportFile", () => {
  test("opens svg artwork through the browser import dialog", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    fileOpenMock.mockResolvedValueOnce({
      handle: {
        kind: "file",
        name: "imported-art.svg",
      },
      name: "imported-art.svg",
      text: async () => "<svg></svg>",
    });

    const { openSvgImportFile } = await importWebDocumentFiles();
    const result = await openSvgImportFile();

    expect(fileOpenMock).toHaveBeenCalledWith({
      description: "SVG artwork",
      excludeAcceptAllOption: true,
      extensions: [".svg"],
      mimeTypes: ["image/svg+xml"],
    });
    expect(result).toEqual({
      contents: "<svg></svg>",
      fileHandle: {
        kind: "file",
        name: "imported-art.svg",
      },
      fileName: "imported-art.svg",
    });
  });
});
