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

test("forwards each browser blob to the desktop batch picker as bytes", async () => {
  const saveDesktopBatch = mock(async () => false);
  stubWindow({
    electron: { documentFiles: { saveExportBatch: saveDesktopBatch } },
  });

  expect(await saveExportBatch(files)).toBe(false);
  expect(saveDesktopBatch).toHaveBeenCalledOnce();
  expect(saveDesktopBatch).toHaveBeenCalledWith([
    { contents: await files[0].blob.arrayBuffer(), fileName: "art.png" },
    { contents: await files[1].blob.arrayBuffer(), fileName: "art.svg" },
  ]);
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
