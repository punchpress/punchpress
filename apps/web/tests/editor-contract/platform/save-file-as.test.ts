import { afterEach, describe, expect, mock, test } from "bun:test";

void mock.module("browser-fs-access", () => ({
  fileOpen: mock(),
  fileSave: mock(),
}));

const importSaveFileAs = () => {
  return import(
    `../../../src/platform/save-file-as.ts?test=${crypto.randomUUID()}`
  );
};

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

const stubDesktop = (target) => {
  const chooseSavePath = mock(async () => target);
  const writeSavedFile = mock(async () => undefined);

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      electron: { documentFiles: { chooseSavePath, writeSavedFile } },
    },
  });

  return { chooseSavePath, writeSavedFile };
};

describe("saveFileAs on desktop", () => {
  test("encodes the format picked in the dialog and writes it there", async () => {
    const { chooseSavePath, writeSavedFile } = stubDesktop({
      fileName: "proud-aunt.jpg",
      filePath: "/tmp/designs/proud-aunt.jpg",
      format: "jpg",
    });
    const encode = mock(async (format) => new Blob([format]));
    const { saveFileAs } = await importSaveFileAs();

    const result = await saveFileAs({
      baseName: "proud-aunt",
      directoryPath: "/tmp/designs/proud-aunt.svg",
      encode,
      formats: ["svg", "png", "jpg"],
    });

    expect(chooseSavePath).toHaveBeenCalledWith({
      defaultBaseName: "proud-aunt",
      directoryPath: "/tmp/designs/proud-aunt.svg",
      formats: ["svg", "png", "jpg"],
    });
    expect(encode).toHaveBeenCalledWith("jpg", "proud-aunt.jpg");
    expect(writeSavedFile).toHaveBeenCalledWith({
      contents: expect.any(ArrayBuffer),
      filePath: "/tmp/designs/proud-aunt.jpg",
    });
    expect(result).toEqual({
      fileHandle: "/tmp/designs/proud-aunt.jpg",
      fileName: "proud-aunt.jpg",
      format: "jpg",
    });
  });

  test("cancelling writes nothing", async () => {
    const { writeSavedFile } = stubDesktop(null);
    const encode = mock(async () => new Blob([]));
    const { saveFileAs } = await importSaveFileAs();

    expect(
      await saveFileAs({ baseName: "art", encode, formats: ["png"] })
    ).toBeNull();
    expect(encode).not.toHaveBeenCalled();
    expect(writeSavedFile).not.toHaveBeenCalled();
  });
});
