import { afterEach, beforeEach, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import type { AgentWorkspace } from "../../../src/platform/agent/desktop-agent-documents";
import { handleDesktopAgentRequest } from "../../../src/platform/agent/desktop-agent-handler";
import type { WorkspaceTab } from "../../../src/workspace/workspace-types";

const PNG_2x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwyhDAA/2wX7+K0jZQAAAABJRU5ErkJggg==",
  "base64"
);
const OWN = "/shirts/own.design";
const originalWindow = globalThis.window;
const disk = new Map<string, Uint8Array>();

const remoteError = (message: string) =>
  new Error(
    `Error invoking remote method 'agent:open-document': Error: ${message}`
  );

beforeEach(() => {
  disk.clear();
  const electron = {
    agentTools: {
      openDocument: async ({ blank, openPaths, path }) => {
        if (blank) {
          if (disk.has(path)) throw remoteError(`${path} already exists.`);
          disk.set(path, blank);
        } else if (openPaths.includes(path)) {
          return { kind: "already-open", path };
        }
        const contents = disk.get(path);
        if (!contents) throw remoteError(`No file at ${path}.`);
        return {
          document: {
            contents: contents.slice().buffer,
            fileHandle: path,
            fileName: path.split("/").at(-1),
          },
          kind: "read",
        };
      },
      readImage: async () => PNG_2x1,
    },
    documentFiles: {
      saveDocument: async ({ contents, fileHandle }) => {
        disk.set(fileHandle, new Uint8Array(contents));
        return { canceled: false, fileHandle, fileName: fileHandle };
      },
    },
  };
  Object.assign(globalThis, {
    window: { electron, requestAnimationFrame: () => 0 },
  });
});

afterEach(() => {
  Object.assign(globalThis, { window: originalWindow });
});

const createTab = (id: string, fileHandle: string | null): WorkspaceTab => ({
  baseName: id,
  editor: new Editor(),
  fileHandle,
  fileKey: fileHandle,
  id,
  kind: "file",
  storageKind: "design",
});

const setup = () => {
  const agent = { id: crypto.randomUUID(), name: "Claude" };
  const person = createTab("person", null);
  person.editor.nodes.addShape({ x: 50, y: 80 });
  let tabs = [person];
  let active = person;
  let isHome = false;
  const workspace = (): AgentWorkspace => ({
    activeEditor: active.editor,
    focusTab: (id) => {
      active = tabs.find((tab) => tab.id === id) ?? active;
      isHome = false;
    },
    getTabs: () => tabs,
    isHome,
    openDocumentTab: async (opened, options) => {
      const tab = createTab(`tab-${tabs.length}`, opened.fileHandle as string);
      await tab.editor.document.design.load(
        new Uint8Array(opened.contents as ArrayBuffer)
      );
      tab.editor.document.markSaved();
      tabs = [...tabs, tab];
      if (!options?.background) active = tab;
      return { tabId: tab.id };
    },
    updateTabFileIdentity: () => undefined,
  });
  const call = async (name: string, args: object = {}, identity = agent) => {
    const result: any = await handleDesktopAgentRequest({
      getWorkspace: workspace,
      request: { agent: identity, args, kind: "call", name },
      signal: new AbortController().signal,
    });
    const { text } = result.content[0];
    return result.isError ? { error: text } : JSON.parse(text);
  };
  return {
    call,
    close: (editor: Editor) => {
      tabs = tabs.filter((tab) => tab.editor !== editor);
    },
    getActive: () => active,
    getTabs: () => tabs,
    goHome: () => {
      isHome = true;
    },
    person,
  };
};

const design = {
  ops: [
    { op: "create", node: { type: "frame", id: "front", name: "Front" } },
    {
      op: "place_image",
      id: "art",
      parentId: "front",
      source: { path: "/art/patch.png" },
      width: 900,
    },
    {
      op: "create",
      node: { type: "text", id: "title", parentId: "front", text: "HELLO" },
    },
  ],
};

test("an agent creates, fills, saves and reopens its own file beside the person's unsaved document", async () => {
  const { call, close, getActive, getTabs, person } = setup();
  const before = person.editor.store.getRecords();

  const created = await call("open_document", { create: true, path: OWN });
  expect(created.document).toEqual({
    name: "tab-1",
    path: OWN,
    unsaved: false,
  });
  expect(created.frames).toEqual([]);
  expect(getActive()).toBe(person);

  expect((await call("edit", design)).created).toEqual([
    "front",
    "art",
    "title",
  ]);
  expect(getTabs()[1].editor.pendingDocumentFit).toBe(true);
  expect((await call("read_document")).document.unsaved).toBe(true);
  expect(await call("save_document")).toEqual({ path: OWN });
  expect((await call("read_document")).document.unsaved).toBe(false);

  close(getTabs()[1].editor);
  expect((await call("edit", design)).error).toContain("was closed");
  expect(person.editor.store.getRecords()).toEqual(before);

  const reopened = await call("open_document", { path: OWN });
  expect(reopened.frames).toMatchObject([{ id: "front", nodeCount: 2 }]);
  const [front] = await call("read_nodes", { frame: "front" });
  expect(front.children).toMatchObject([
    { id: "art", pixelHeight: 1, pixelWidth: 2, width: 900 },
    { id: "title", text: "HELLO", type: "text" },
  ]);
  expect(person.editor.store.getRecords()).toEqual(before);
  expect(person.editor.document.isDirty).toBe(true);
});

test("each agent keeps its own document, and leaving returns to the person's", async () => {
  const { call, person } = setup();
  const other = { id: "a2", name: "Codex" };
  await call("open_document", { create: true, path: OWN });
  expect((await call("read_document", {}, other)).document.path).toBeNull();
  const left = await call("open_document");
  expect(left.document).toMatchObject({ path: null, unsaved: true });
  expect(left.looseNodeIds).toEqual(
    person.editor.nodes.all.map(({ id }) => id)
  );
});

test("from Home the new document comes forward, and other tools say how to start", async () => {
  const { call, getActive, getTabs, goHome } = setup();
  goHome();
  expect((await call("read_document")).error).toContain("open_document");
  await call("open_document", { create: true, path: OWN });
  expect(getActive()).toBe(getTabs()[1]);
});

test("a failed open keeps the agent where it was", async () => {
  const { call } = setup();
  await call("open_document", { create: true, path: OWN });
  expect(await call("open_document", { create: true, path: OWN })).toEqual({
    error: `${OWN} already exists.`,
  });
  expect((await call("open_document", { path: "/gone.design" })).error).toBe(
    "No file at /gone.design."
  );
  expect((await call("read_document")).document.path).toBe(OWN);
});

test("saving a document without a file explains what to do instead of asking the person", async () => {
  const { call } = setup();
  expect((await call("save_document")).error).toContain("never been saved");
});
