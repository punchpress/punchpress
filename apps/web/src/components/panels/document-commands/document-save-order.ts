import type { Editor } from "@punchpress/engine";
import type { PunchDocumentHandle } from "@/platform/web-document-files";
import type {
  DocumentTabSummary,
  UpdateTabIdentity,
} from "./document-command-types";

interface FileTab {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  id: string;
  storageKind?: "design" | "folder" | "svg";
}

export interface SaveTarget {
  tab: FileTab;
  updateIdentity: UpdateTabIdentity;
}

interface PendingSave {
  changesTarget: boolean;
  done: Promise<void>;
  tab: FileTab;
}

const pending = new WeakMap<Editor, PendingSave>();

export const saveInOrder = <Options extends SaveTarget, Result>(
  options: Options,
  write: (options: Options, after?: Promise<void>) => Promise<Result>,
  mode: "save" | "save-as"
) => {
  const { editor } = options.tab;
  const previous = pending.get(editor);
  const tab = previous?.tab ?? { ...options.tab };
  const changesTarget = mode === "save-as" || !tab.fileHandle;
  const updateIdentity: UpdateTabIdentity = (id, identity) => {
    tab.baseName = identity.baseName || tab.baseName;
    tab.fileHandle = identity.fileHandle;
    tab.storageKind = identity.storageKind ?? tab.storageKind;
    options.updateIdentity(id, identity);
  };
  const save = async () => {
    if (previous && (previous.changesTarget || changesTarget)) {
      await previous.done;
    }
    return write({ ...options, tab, updateIdentity }, previous?.done);
  };

  const result = save();
  const done = Promise.allSettled([previous?.done, result]).then(() => {
    if (pending.get(editor)?.done === done) pending.delete(editor);
  });
  pending.set(editor, {
    changesTarget: changesTarget || !!previous?.changesTarget,
    done,
    tab,
  });
  return result;
};

export const hasUnsavedChanges = (tab: DocumentTabSummary) =>
  tab.kind === "file" &&
  (pending.has(tab.editor) || !tab.fileHandle || tab.editor.document.isDirty);

export const waitForDocumentSaves = async (tab: DocumentTabSummary) => {
  let current = tab;
  let save = pending.get(tab.editor);
  while (save) {
    await save.done;
    current = {
      ...tab,
      ...save.tab,
      storageKind: save.tab.storageKind ?? tab.storageKind,
    };
    save = pending.get(tab.editor);
  }
  return current;
};
