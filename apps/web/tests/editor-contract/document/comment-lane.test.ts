import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import {
  CommentRecordType,
  CommentThreadRecordType,
  createPunchPackage,
  DEFAULT_PAGE_ID,
  loadPunchPackageContents,
} from "@punchpress/punch-schema";
import { readZipArchive } from "../../../../../packages/punch-schema/src/zip";

const THREAD_ID = "comment-thread:review";

const addThread = (editor: Editor) => {
  editor.store.put([
    CommentThreadRecordType.create({
      anchor: { type: "page" },
      createdAt: 1,
      createdBy: "reviewer",
      id: THREAD_ID,
      number: 1,
      pageId: DEFAULT_PAGE_ID,
    }),
    CommentRecordType.create({
      authorId: "reviewer",
      body: "Make the title bigger",
      createdAt: 1,
      pageId: DEFAULT_PAGE_ID,
      threadId: THREAD_ID,
    }),
  ]);
};

const createEditorWithShape = () => {
  const editor = new Editor();
  editor.insertNodes([{ ...createDefaultShapeNode(), id: "shape" }]);
  return editor;
};

describe("comment lane", () => {
  test("comments stay out of undo and out of the drawing snapshot", () => {
    const editor = createEditorWithShape();
    const drawing = editor.getSnapshot();

    editor.run(() => addThread(editor));

    expect(editor.store.has(THREAD_ID)).toBe(true);
    expect(editor.getSnapshot()).toEqual(drawing);

    editor.undo();

    expect(editor.store.has(THREAD_ID)).toBe(true);
    expect(editor.getNode("shape")).toBeNull();

    editor.loadSnapshot(drawing);

    expect(editor.getNode("shape")).not.toBeNull();
    expect(editor.store.has(THREAD_ID)).toBe(true);
  });

  test("a saved package keeps comments in comments.json and reopens with them", () => {
    const editor = createEditorWithShape();
    addThread(editor);

    const packageBytes = createPunchPackage(editor.serializeDocument());
    const entries = readZipArchive(packageBytes);
    const documentJson = JSON.parse(
      new TextDecoder().decode(entries.get("document.json"))
    );
    const commentsJson = JSON.parse(
      new TextDecoder().decode(entries.get("comments.json"))
    );

    expect(documentJson.lanes).toBeUndefined();
    expect(documentJson.records.some((record) => record.id === THREAD_ID)).toBe(
      false
    );
    expect(commentsJson.records.map((record) => record.typeName)).toEqual([
      "comment-thread",
      "comment",
    ]);

    const reopened = new Editor();
    reopened.loadDocument(loadPunchPackageContents(packageBytes));

    expect(reopened.getNode("shape")).not.toBeNull();
    expect(reopened.store.get(THREAD_ID)).toMatchObject({
      anchor: { type: "page" },
      createdBy: "reviewer",
    });
  });
});

describe("new document", () => {
  test("starts without the previous document's comments", () => {
    const editor = createEditorWithShape();
    addThread(editor);

    editor.newDocument();

    expect(editor.store.has(THREAD_ID)).toBe(false);
    expect(editor.nodes).toEqual([]);
  });
});
