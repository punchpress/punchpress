import type { TextNodeDocument } from "@punchpress/punch-schema";
import { remapCharacterStyles } from "../../nodes";

export interface TextInputChange {
  caret: number;
  history?: "undo" | "redo";
}

interface Snapshot {
  styles: TextNodeDocument["characterStyles"];
  text: string;
}

export const createTextInputHistory = () => {
  const undo: Snapshot[] = [];
  const redo: Snapshot[] = [];

  const clear = () => {
    undo.length = 0;
    redo.length = 0;
  };

  const change = (
    previous: Snapshot,
    value: string,
    start: number,
    input?: TextInputChange
  ) => {
    if (!input) {
      clear();
      return remapCharacterStyles(previous.styles, previous.text, value);
    }

    if (input.history) {
      const [source, target] =
        input.history === "undo" ? [undo, redo] : [redo, undo];
      let index = source.length - 1;
      while (index >= 0 && source[index]?.text !== value) index--;
      if (index >= 0) {
        target.push(previous, ...source.splice(index + 1).reverse());
        return source.pop()?.styles;
      }
      clear();
    } else {
      redo.length = 0;
      if (previous.styles?.length || undo.length > 0) undo.push(previous);
    }
    return remapCharacterStyles(previous.styles, previous.text, value, {
      start,
      caret: input.caret,
    });
  };

  return { change, clear };
};
