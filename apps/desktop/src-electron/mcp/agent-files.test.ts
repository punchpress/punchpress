import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mockElectronModule } from "../test-electron-mock";

const handlers = new Map<string, (...args: unknown[]) => Promise<any>>();
let folder = "";
let recentsChanged = 0;

beforeEach(async () => {
  folder = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "punchpress-agent-files-"))
  );
  recentsChanged = 0;
  mockElectronModule({
    app: {
      addRecentDocument: () => undefined,
      clearRecentDocuments: () => undefined,
      getPath: () => folder,
    },
    ipcMain: {
      handle: (channel: string, handler: (...args: unknown[]) => any) =>
        handlers.set(channel, handler),
    },
  });
  const { registerAgentFileHandlers } = await import(
    `./agent-files.ts?test=${crypto.randomUUID()}`
  );
  const { openDocumentAtPath } = await import(
    `../recent-documents.ts?test=${crypto.randomUUID()}`
  );
  registerAgentFileHandlers({
    openDocument: openDocumentAtPath,
    onRecentDocumentsChanged: () => {
      recentsChanged += 1;
    },
  });
});

afterEach(() => rm(folder, { force: true, recursive: true }));

const openDocument = (payload: {
  blank?: Uint8Array;
  openPaths?: string[];
  path: string;
}) => handlers.get("agent:open-document")?.({}, { openPaths: [], ...payload });
const readImage = (file: string) =>
  handlers.get("agent:read-image")?.({}, file);

test("creating a document makes its folder and opens the new file", async () => {
  const file = path.join(folder, "shirts", "new.design");
  const opened = await openDocument({ blank: new Uint8Array([7]), path: file });
  expect(opened).toMatchObject({
    document: { fileHandle: file, fileName: "new.design" },
    kind: "read",
  });
  expect([...new Uint8Array(opened.document.contents)]).toEqual([7]);
  expect([...(await readFile(file))]).toEqual([7]);
  expect(recentsChanged).toBe(1);
});

test("creating never replaces a file or a document the person has open", async () => {
  const file = path.join(folder, "taken.design");
  await writeFile(file, "theirs");
  const blank = new Uint8Array([7]);
  await expect(openDocument({ blank, path: file })).rejects.toThrow(
    "already exists"
  );
  expect(await readFile(file, "utf8")).toBe("theirs");

  const deleted = path.join(folder, "deleted.design");
  await expect(
    openDocument({ blank, openPaths: [deleted], path: deleted })
  ).rejects.toThrow("already exists");
});

test("a file the person has open is recognized through another path to it", async () => {
  const real = path.join(folder, "real");
  await mkdir(real);
  await symlink(real, path.join(folder, "alias"));
  const file = path.join(real, "a.design");
  await writeFile(file, "a");
  await writeFile(path.join(real, "b.design"), "b");
  const openPaths = [path.join(real, "b.design"), file];
  const alias = path.join(folder, "alias", "a.design");
  expect(await openDocument({ openPaths, path: alias })).toEqual({
    kind: "already-open",
    path: file,
  });
});

test("paths that cannot be opened say why", async () => {
  await mkdir(path.join(folder, "bundle.design"));
  const reject = (file: string, reason: string) =>
    expect(openDocument({ path: file })).rejects.toThrow(reason);
  await reject(path.join(folder, "gone.design"), "create: true");
  await reject(path.join(folder, "bundle.design"), "is a folder");
  await reject(path.join(folder, "art.svg"), ".design files");
  await reject("shirts/new.design", "absolute path");
});

test("an image is read from an absolute path", async () => {
  const file = path.join(folder, "art.png");
  await writeFile(file, new Uint8Array([1, 2, 3]));
  expect([...(await readImage(file))]).toEqual([1, 2, 3]);
  await expect(readImage("art.png")).rejects.toThrow("absolute path");
  await expect(readImage(`${file}.gone`)).rejects.toThrow("No file at");
  await expect(readImage(folder)).rejects.toThrow("not a file");
});
