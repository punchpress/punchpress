import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import {
  CommentRecordType,
  CommentThreadRecordType,
  DEFAULT_PAGE_ID,
} from "@punchpress/punch-schema";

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
  editor.nodes.insert([{ ...createDefaultShapeNode(), id: "shape" }]);
  return editor;
};

describe("comment lane", () => {
  test("comments stay out of undo and out of the drawing snapshot", () => {
    const editor = createEditorWithShape();
    const drawing = editor.document.getSnapshot();

    editor.run(() => addThread(editor));

    expect(editor.store.has(THREAD_ID)).toBe(true);
    expect(editor.document.getSnapshot()).toEqual(drawing);

    editor.history.undo();

    expect(editor.store.has(THREAD_ID)).toBe(true);
    expect(editor.nodes.get("shape")).toBeNull();

    editor.document.loadSnapshot(drawing);

    expect(editor.nodes.get("shape")).not.toBeNull();
    expect(editor.store.has(THREAD_ID)).toBe(true);
  });

  test("a saved folder workspace keeps comments in comments.json and reopens with them", async () => {
    const editor = createEditorWithShape();
    addThread(editor);

    const bundle = await editor.document.buildFolderWorkspaceAsync();
    const commentsJson = JSON.parse(bundle.commentsJson ?? "{}");

    expect(bundle.manifest.comments).toBe("comments.json");
    expect(commentsJson.records.map((record) => record.typeName)).toEqual([
      "comment-thread",
      "comment",
    ]);

    const reopened = new Editor();
    await reopened.document.loadFolderWorkspace({
      assets: Object.fromEntries(bundle.assets),
      commentsJson: bundle.commentsJson,
      folderName: "test-project",
      fonts: [],
      manifestJson: bundle.manifestJson,
      rootVisualFiles: [],
      svgFilesByName: {
        ...Object.fromEntries(bundle.frameSvgs),
        ...(bundle.pasteboardSvg
          ? { "pasteboard.svg": bundle.pasteboardSvg }
          : {}),
      },
    });

    expect(reopened.nodes.get("shape")).not.toBeNull();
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

    editor.document.new();

    expect(editor.store.has(THREAD_ID)).toBe(false);
    expect(editor.nodes.all).toEqual([]);
  });
});
