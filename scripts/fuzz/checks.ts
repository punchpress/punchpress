import type { Editor } from "../../packages/engine/src/index";
import { FuzzError } from "./errors";
import { stableStringify } from "./inspect";

export type Checked = (result: string | { skipped: string }) => void;

export const verify = (condition: boolean, message: string) => {
  if (!condition) throw new FuzzError("product-error", "action", message);
};

export const checkHistory = (
  editor: Editor,
  before: string,
  checked: Checked
) => {
  const after = historyState(editor);
  if (before === after) {
    checked({ skipped: "undo/redo requires a document change" });
    return;
  }
  editor.history.undo();
  verify(
    historyState(editor) === before,
    "Undo failed to restore the pre-gesture document."
  );
  editor.history.redo();
  verify(
    historyState(editor) === after,
    "Redo failed to restore the committed document."
  );
  checked("gesture-undo-redo");
};

export const historyState = (editor: Editor) =>
  stableStringify(editor.nodes.all);
