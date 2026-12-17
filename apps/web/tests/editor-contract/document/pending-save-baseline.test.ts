import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import {
  saveDocumentTab,
  saveDocumentTabAs,
} from "../../../src/components/panels/document-commands/save-document-tab";
import type { DocumentSaveResult } from "../../../src/platform/web-document-files";

const createFileTab = (id: string, fileHandle: string | null = null) => {
  const editor = new Editor();
  editor.nodes.addShape({ x: 100, y: 100 });

  return { baseName: id, editor, fileHandle, id };
};

const deferredWrite = () => {
  let resolve!: (result: DocumentSaveResult) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<DocumentSaveResult>(
    (resolveWrite, rejectWrite) => {
      resolve = resolveWrite;
      reject = rejectWrite;
    }
  );

  return { promise, reject, resolve };
};

describe("pending document save", () => {
  test("an edit during async serialization remains dirty after save", async () => {
    const tab = createFileTab("serializing", "/tmp/serializing.svg");
    const saveSvg = tab.editor.document.saveSvgAsync.bind(tab.editor);
    let signalSerializationStarted!: () => void;
    const serializationStarted = new Promise<void>((resolve) => {
      signalSerializationStarted = resolve;
    });
    let releaseSerialization!: () => void;
    const serializationBlocked = new Promise<void>((resolve) => {
      releaseSerialization = resolve;
    });
    tab.editor.document.saveSvgAsync = async () => {
      signalSerializationStarted();
      await serializationBlocked;
      return saveSvg();
    };
    let writtenSvg = "";

    const saving = saveDocumentTab({
      tab,
      updateIdentity: () => undefined,
      writeFile: (svg) => {
        writtenSvg = svg;
        return Promise.resolve({
          canceled: false,
          fileHandle: "/tmp/serializing.svg",
          fileName: "serializing.svg",
        });
      },
    });
    await serializationStarted;
    tab.editor.nodes.addShape({ x: 200, y: 200 });
    releaseSerialization();
    await saving;

    expect(writtenSvg).toContain("xmlns:punch=");
    expect(tab.editor.document.isDirty).toBe(true);
  });

  test("successful slow write saves only its snapshot and stays on its tab", async () => {
    const tab = createFileTab("first", "/tmp/first.svg");
    const otherTab = createFileTab("second", "/tmp/second.svg");
    const write = deferredWrite();
    const updatedTabs: string[] = [];
    let writtenSvg = "";
    let signalWriteStarted!: () => void;
    const writeStarted = new Promise<void>((resolve) => {
      signalWriteStarted = resolve;
    });

    const saving = saveDocumentTab({
      tab,
      updateIdentity: (id) => updatedTabs.push(id),
      writeFile: (svg) => {
        writtenSvg = svg;
        signalWriteStarted();
        return write.promise;
      },
    });

    await writeStarted;
    tab.editor.nodes.addShape({ x: 200, y: 200 });
    const editedCount = tab.editor.nodes.all.length;
    otherTab.editor.nodes.addShape({ x: 300, y: 300 });
    write.resolve({
      canceled: false,
      fileHandle: "/tmp/first.svg",
      fileName: "first.svg",
    });

    expect(await saving).toEqual({ copy: false, fileName: "first.svg" });
    expect(updatedTabs).toEqual(["first"]);
    expect(tab.editor.document.isDirty).toBe(true);
    expect(otherTab.editor.document.isDirty).toBe(true);
    expect(tab.editor.nodes.all.length).toBe(editedCount);

    const reopened = new Editor();
    await reopened.document.loadSvg(writtenSvg);
    expect(reopened.nodes.all.length).toBe(1);
    expect(reopened.nodes.all.length).not.toBe(editedCount);

    tab.editor.history.undo();
    expect(tab.editor.document.isDirty).toBe(false);
    tab.editor.history.redo();
    expect(tab.editor.document.isDirty).toBe(true);
  });

  test("failed slow write preserves dirty state and file identity", async () => {
    const tab = createFileTab("failed", "/tmp/failed.svg");
    const write = deferredWrite();
    const updatedTabs: string[] = [];
    let signalWriteStarted!: () => void;
    const writeStarted = new Promise<void>((resolve) => {
      signalWriteStarted = resolve;
    });
    const saving = saveDocumentTab({
      tab,
      updateIdentity: (id) => updatedTabs.push(id),
      writeFile: () => {
        signalWriteStarted();
        return write.promise;
      },
    });

    await writeStarted;
    tab.editor.nodes.addShape({ x: 200, y: 200 });
    write.reject(new Error("write failed"));

    await expect(saving).rejects.toThrow("write failed");
    expect(tab.editor.document.isDirty).toBe(true);
    expect(tab.fileHandle).toBe("/tmp/failed.svg");
    expect(updatedTabs).toEqual([]);

    tab.editor.history.undo();
    expect(tab.editor.document.isDirty).toBe(true);
  });

  test("canceling a native Save As keeps the old handle and dirty state", async () => {
    const tab = createFileTab("original", "/tmp/original.svg");
    const result = await saveDocumentTabAs({
      tab,
      saveFile: async ({ formats }) => {
        expect(formats[0]).toBe("design");
        return null;
      },
      updateIdentity: () => {
        throw new Error("Unexpected identity update");
      },
    });
    expect(result).toBeNull();
    expect(tab.editor.document.isDirty).toBe(true);
  });

  test("Save As marks the encoded version clean when the picker outlasts another edit", async () => {
    const tab = createFileTab("poster", "/tmp/poster.svg");
    const reopened = new Editor();
    await saveDocumentTabAs({
      tab,
      saveFile: async ({ encode }) => {
        tab.editor.nodes.addShape({ x: 300, y: 350 });
        const bytes = await (await encode("design")).arrayBuffer();
        await reopened.document.design.load(new Uint8Array(bytes));
        return {
          fileHandle: "/tmp/proof.design",
          fileName: "proof.design",
          format: "design",
        };
      },
      updateIdentity: () => undefined,
    });

    expect(reopened.nodes.all).toHaveLength(2);
    expect(tab.editor.document.isDirty).toBe(false);
    tab.editor.history.undo();
    expect(tab.editor.document.isDirty).toBe(true);
  });

  test("native Save As adopts the new path and leaves edits made during the write dirty", async () => {
    const tab = createFileTab("original", "/tmp/original.svg");
    const identities: unknown[] = [];
    const reopened = new Editor();
    await saveDocumentTabAs({
      tab,
      saveFile: async ({ encode }) => {
        const bytes = await (
          await encode("design", "Saved.design")
        ).arrayBuffer();
        tab.editor.nodes.addShape({ x: 300, y: 240 });
        await reopened.document.design.load(new Uint8Array(bytes));
        return {
          fileHandle: "/tmp/Saved.design",
          fileName: "Saved.design",
          format: "design",
        };
      },
      updateIdentity: (_id, identity) => identities.push(identity),
    });
    expect(identities).toEqual([
      {
        fileHandle: "/tmp/Saved.design",
        baseName: "Saved",
        storageKind: "design",
      },
    ]);
    expect(tab.editor.document.isDirty).toBe(true);
    expect(reopened.nodes.all).toHaveLength(1);
  });

  test("save as updates identity but leaves a later edit dirty", async () => {
    const tab = createFileTab("original", "/tmp/original.svg");
    const write = deferredWrite();
    const identities: unknown[] = [];
    let writtenSvg = "";
    let signalWriteStarted!: () => void;
    const writeStarted = new Promise<void>((resolve) => {
      signalWriteStarted = resolve;
    });
    const saving = saveDocumentTabAs({
      saveFile: async ({ encode }) => {
        writtenSvg = await (await encode("svg")).text();
        signalWriteStarted();
        await write.promise;
        return {
          fileHandle: "/tmp/renamed.svg",
          fileName: "renamed.svg",
          format: "svg",
        };
      },
      tab,
      updateIdentity: (_id, identity) => identities.push(identity),
    });

    await writeStarted;
    tab.editor.nodes.addShape({ x: 200, y: 200 });
    write.resolve({
      canceled: false,
      fileHandle: "/tmp/renamed.svg",
      fileName: "renamed.svg",
    });

    expect(await saving).toEqual({ copy: false, fileName: "renamed.svg" });
    expect(identities).toEqual([
      {
        baseName: "renamed",
        fileHandle: "/tmp/renamed.svg",
        storageKind: "svg",
      },
    ]);
    expect(tab.editor.document.isDirty).toBe(true);

    const reopened = new Editor();
    await reopened.document.loadSvg(writtenSvg);
    expect(reopened.nodes.all.length).toBe(1);
  });
});
