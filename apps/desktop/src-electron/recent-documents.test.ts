import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mockElectronModule } from "./test-electron-mock";

const clearRecentDocumentsMock = mock(() => undefined);
const addRecentDocumentMock = mock((_filePath: string) => undefined);

let userDataPath = "";

const registerMocks = () => {
  mockElectronModule({
    app: {
      addRecentDocument: addRecentDocumentMock,
      clearRecentDocuments: clearRecentDocumentsMock,
      getPath: (key: string) => {
        if (key === "userData") {
          return userDataPath;
        }

        return "/tmp";
      },
    },
  });
};

const importRecentDocuments = () => {
  return import(`./recent-documents.ts?test=${crypto.randomUUID()}`);
};

const createTempDir = () =>
  mkdtemp(path.join(os.tmpdir(), "punchpress-recents-"));

describe("desktop recent documents", () => {
  beforeEach(() => {
    registerMocks();
  });

  afterEach(async () => {
    clearRecentDocumentsMock.mockClear();
    addRecentDocumentMock.mockClear();

    if (userDataPath) {
      await rm(userDataPath, { force: true, recursive: true });
      userDataPath = "";
    }
  });

  test("prunes unavailable documents and persists the cleaned list", async () => {
    userDataPath = await createTempDir();

    const existingFilePath = path.join(userDataPath, "existing.svg");
    const missingFilePath = path.join(userDataPath, "missing.svg");
    await writeFile(existingFilePath, "existing contents", "utf8");
    await writeFile(missingFilePath, "temporary contents", "utf8");

    const { getRecentDocuments, rememberRecentDocument } =
      await importRecentDocuments();
    await rememberRecentDocument(missingFilePath);
    await rememberRecentDocument(existingFilePath);
    await rm(missingFilePath);

    const recentDocuments = await getRecentDocuments();
    const storagePath = path.join(userDataPath, "recent-documents.json");
    const persistedRecentDocuments = JSON.parse(
      await readFile(storagePath, "utf8")
    );

    expect(recentDocuments).toEqual([
      expect.objectContaining({
        fileName: "existing.svg",
        filePath: existingFilePath,
      }),
    ]);
    expect(persistedRecentDocuments).toEqual(recentDocuments);
    expect(clearRecentDocumentsMock).toHaveBeenCalled();
    expect(addRecentDocumentMock).toHaveBeenLastCalledWith(existingFilePath);
  });

  test("removes a missing recent document when it is reopened", async () => {
    userDataPath = await createTempDir();

    const missingFilePath = path.join(userDataPath, "missing-open.svg");
    await writeFile(missingFilePath, "temporary contents", "utf8");

    const { getRecentDocuments, openRecentDocument, rememberRecentDocument } =
      await importRecentDocuments();
    await rememberRecentDocument(missingFilePath);
    await rm(missingFilePath);

    const openedDocument = await openRecentDocument(missingFilePath);
    const remainingRecentDocuments = await getRecentDocuments();

    expect(openedDocument).toBeNull();
    expect(remainingRecentDocuments).toEqual([]);
  });

  test("previews only recent SVGs without reordering history", async () => {
    userDataPath = await createTempDir();
    const first = path.join(userDataPath, "first.svg");
    const second = path.join(userDataPath, "second.svg");
    await writeFile(first, "<svg/>");
    await writeFile(second, "<svg/>");
    const { rememberRecentDocument, readRecentPreview, getRecentDocuments } =
      await importRecentDocuments();
    await rememberRecentDocument(first);
    expect(await readRecentPreview(second)).toBeNull();
    const saved = await rememberRecentDocument(second);
    expect(new TextDecoder().decode(await readRecentPreview(first))).toBe(
      "<svg/>"
    );
    expect(await getRecentDocuments()).toEqual(saved);
  });

  test("clears persisted recent documents", async () => {
    userDataPath = await createTempDir();

    const existingFilePath = path.join(userDataPath, "existing-clear.svg");
    await writeFile(existingFilePath, "existing contents", "utf8");

    const { clearRecentDocuments, getRecentDocuments, rememberRecentDocument } =
      await importRecentDocuments();
    await rememberRecentDocument(existingFilePath);
    clearRecentDocumentsMock.mockClear();
    addRecentDocumentMock.mockClear();
    await clearRecentDocuments();

    expect(await getRecentDocuments()).toEqual([]);
    expect(clearRecentDocumentsMock).toHaveBeenCalled();
    expect(addRecentDocumentMock).not.toHaveBeenCalled();
  });
});
