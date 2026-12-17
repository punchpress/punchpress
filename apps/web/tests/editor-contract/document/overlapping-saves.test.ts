import { expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import { saveDocumentTab } from "../../../src/components/panels/document-commands/save-document-tab";

const createTab = (id: string) => {
  const editor = new Editor();
  editor.nodes.addShape({ x: 50, y: 80 });
  return { baseName: id, editor, fileHandle: id + ".svg", id };
};

test("overlapping saves keep their own snapshots and write in order without blocking other tabs", async () => {
  const tab = createTab("first");
  const other = createTab("second");
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const saved: string[] = [];
  const save = (target = tab) =>
    saveDocumentTab({
      tab: target,
      updateIdentity: () => undefined,
      writeFile: async (contents) => {
        if (target === tab) {
          if (!startedOnce) {
            startedOnce = true;
            started.resolve();
            await release.promise;
          }
          saved.push(contents);
        }
        return {
          canceled: false,
          fileHandle: target.fileHandle,
          fileName: target.fileHandle,
        };
      },
    });

  let startedOnce = false;
  const first = save();
  await started.promise;
  tab.editor.nodes.addShape({ x: 200, y: 250 });
  const second = save();
  tab.editor.nodes.addShape({ x: 300, y: 350 });
  await save(other);
  expect(other.editor.document.isDirty).toBe(false);
  release.resolve();
  await Promise.all([first, second]);

  expect(saved).toHaveLength(2);
  const reopened = new Editor();
  await reopened.document.loadSvg(saved[0]);
  expect(reopened.nodes.all).toHaveLength(1);
  await reopened.document.loadSvg(saved[1]);
  expect(reopened.nodes.all).toHaveLength(2);
  expect(tab.editor.document.isDirty).toBe(true);
  tab.editor.history.undo();
  expect(tab.editor.document.isDirty).toBe(false);
});
