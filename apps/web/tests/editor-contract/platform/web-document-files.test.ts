import { afterEach, describe, expect, test } from "bun:test";
import {
  getDocumentBaseName,
  openDocumentFile,
  openSvgImportFile,
  saveSvgDocumentFile,
} from "../../../src/platform/web-document-files";

const restoreWindow = () => {
  Reflect.deleteProperty(globalThis, "window");
};

const createFileOpenRecorder = (result: unknown) => {
  const calls: unknown[] = [];

  return {
    calls,
    fileOpen: (async (options: unknown) => {
      calls.push(options);
      return result;
    }) as never,
  };
};

afterEach(() => {
  restoreWindow();
});

describe("saveSvgDocumentFile", () => {
  test("writes over the current desktop file without asking", async () => {
    const desktopCalls: unknown[] = [];
    let browserFileSaveCalled = false;

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        electron: {
          documentFiles: {
            saveDocument: async (payload: unknown) => {
              desktopCalls.push(payload);
              return {
                canceled: false,
                fileHandle: "/tmp/original-folder/original-design.svg",
                fileName: "original-design.svg",
              };
            },
          },
        },
      },
    });

    await saveSvgDocumentFile(
      '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      "original-design",
      "/tmp/original-folder/original-design.svg",
      {
        fileSave: (async () => {
          browserFileSaveCalled = true;
          throw new Error("fileSave should not be called in desktop tests.");
        }) as never,
      }
    );

    expect(desktopCalls).toEqual([
      {
        contents: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        defaultFileName: "original-design.svg",
        directoryPath: "/tmp/original-folder/original-design.svg",
        fileHandle: "/tmp/original-folder/original-design.svg",
      },
    ]);
    expect(browserFileSaveCalled).toBe(false);
  });
});

describe("getDocumentBaseName", () => {
  test("strips svg extensions when deriving the document name", () => {
    expect(getDocumentBaseName("imported-art.svg")).toBe("imported-art");
  });
});

describe("openDocumentFile", () => {
  test("opens SVG documents through the browser open dialog", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    const recorder = createFileOpenRecorder({
      handle: {
        kind: "file",
        name: "design.svg",
      },
      name: "design.svg",
      text: async () => '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    });

    const result = await openDocumentFile({ fileOpen: recorder.fileOpen });

    expect(recorder.calls).toEqual([
      {
        description: "Designs, SVG documents and images",
        excludeAcceptAllOption: true,
        extensions: [".design", ".svg", ".png", ".jpg", ".jpeg"],
        mimeTypes: [
          "application/zip",
          "image/svg+xml",
          "image/png",
          "image/jpeg",
        ],
        multiple: true,
      },
    ]);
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
    const recorder = createFileOpenRecorder([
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

    const result = (await openDocumentFile({
      fileOpen: recorder.fileOpen,
    })) as any;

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
    const recorder = createFileOpenRecorder(picked);

    expect(await openDocumentFile({ fileOpen: recorder.fileOpen })).toEqual({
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
    const recorder = createFileOpenRecorder({
      handle: {
        kind: "file",
        name: "imported-art.svg",
      },
      name: "imported-art.svg",
      text: async () => "<svg></svg>",
    });

    const result = await openSvgImportFile({ fileOpen: recorder.fileOpen });

    expect(recorder.calls).toEqual([
      {
        description: "SVG artwork",
        excludeAcceptAllOption: true,
        extensions: [".svg"],
        mimeTypes: ["image/svg+xml"],
      },
    ]);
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
