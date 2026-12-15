import { afterEach, expect, mock, test } from "bun:test";
import { saveExportBatch } from "../../../src/platform/save-export-batch";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

const stubWindow = (value: unknown) => {
  Object.defineProperty(globalThis, "window", { configurable: true, value });
};

afterEach(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, "window", originalWindow);
  } else {
    Reflect.deleteProperty(globalThis, "window");
  }
});

const files = [
  { blob: new Blob(["image"]), fileName: "art.png" },
  { blob: new Blob(["<svg/>"]), fileName: "art.svg" },
];

test("chooses the desktop export folder before resolving lazy blobs and writes bytes", async () => {
  const chooseExportDirectory = mock(async () => "/exports");
  const writeExportBatch = mock(async () => true);
  const getBlob = mock(async () => new Blob(["lazy"]));
  stubWindow({
    electron: {
      documentFiles: { chooseExportDirectory, writeExportBatch },
    },
  });

  expect(
    await saveExportBatch([
      { fileName: "art.png", getBlob },
      { blob: files[1].blob, fileName: "art.svg" },
    ])
  ).toBe(true);
  expect(chooseExportDirectory).toHaveBeenCalledWith(["art.png", "art.svg"]);
  expect(getBlob).toHaveBeenCalledOnce();
  expect(writeExportBatch).toHaveBeenCalledWith({
    directory: "/exports",
    files: [
      { contents: await new Blob(["lazy"]).arrayBuffer(), fileName: "art.png" },
      { contents: await files[1].blob.arrayBuffer(), fileName: "art.svg" },
    ],
  });
});

test("cancelling the desktop export folder picker skips resolving lazy blobs", async () => {
  const chooseExportDirectory = mock(async () => null);
  const writeExportBatch = mock(async () => true);
  const getBlob = mock(async () => new Blob(["never"]));
  stubWindow({
    electron: {
      documentFiles: { chooseExportDirectory, writeExportBatch },
    },
  });

  expect(await saveExportBatch([{ fileName: "art.png", getBlob }])).toBe(false);
  expect(chooseExportDirectory).toHaveBeenCalledWith(["art.png"]);
  expect(getBlob).not.toHaveBeenCalled();
  expect(writeExportBatch).not.toHaveBeenCalled();
});

test("cancelling the browser folder picker returns false", async () => {
  const showDirectoryPicker = mock(async () => {
    throw new DOMException("Cancelled", "AbortError");
  });
  stubWindow({ showDirectoryPicker });

  expect(await saveExportBatch(files)).toBe(false);
  expect(showDirectoryPicker).toHaveBeenCalledWith({ mode: "readwrite" });
});

test("browser exports preserve existing files and folders with matching names", async () => {
  const written = new Map<string, string>();
  const directory = {
    getFileHandle: async (name: string, options?: FileSystemGetFileOptions) => {
      if (name === "art (2).png") {
        throw new DOMException("A directory exists", "TypeMismatchError");
      }
      if (name !== "art.png" && !options?.create) {
        throw new DOMException("No file exists", "NotFoundError");
      }
      return {
        createWritable: () =>
          new WritableStream<Uint8Array>({
            write: (chunk) => {
              written.set(name, new TextDecoder().decode(chunk));
            },
          }),
      };
    },
  };
  const showDirectoryPicker = mock(async () => directory);
  stubWindow({ showDirectoryPicker });

  expect(await saveExportBatch(files)).toBe(true);
  expect(showDirectoryPicker).toHaveBeenCalledOnce();
  expect([...written]).toEqual([
    ["art (3).png", "image"],
    ["art.svg", "<svg/>"],
  ]);
});
