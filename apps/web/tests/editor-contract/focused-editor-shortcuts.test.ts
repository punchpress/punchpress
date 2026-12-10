import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const DOM_CLASS_NAMES = ["Element", "HTMLElement", "Node"] as const;
const globalScope = globalThis as Record<string, unknown>;
const originalDomClasses = DOM_CLASS_NAMES.map((name) => globalScope[name]);

beforeAll(() => {
  for (const name of DOM_CLASS_NAMES) {
    globalScope[name] ??= class {};
  }
});

afterAll(() => {
  DOM_CLASS_NAMES.forEach((name, index) => {
    globalScope[name] = originalDomClasses[index];
  });
});

const pressKey = (editor: Editor, key: string, code: string) => {
  let prevented = false;

  editor.handleKeyDown({
    altKey: false,
    code,
    ctrlKey: false,
    key,
    metaKey: false,
    preventDefault: () => {
      prevented = true;
    },
    shiftKey: false,
    target: null,
  });

  return prevented;
};

describe("focused editor shortcuts", () => {
  test("only the focused editor of two reacts to a keydown", () => {
    const editorA = new Editor();
    const editorB = new Editor();

    editorA.focus();
    editorB.blur();

    pressKey(editorA, "t", "KeyT");
    pressKey(editorB, "t", "KeyT");

    expect(editorA.activeTool).toBe("text");
    expect(editorB.activeTool).toBe("pointer");
  });

  test("an editor ignores keydowns until focused and again after blur", () => {
    const editor = new Editor();

    expect(editor.getIsFocused()).toBe(false);
    pressKey(editor, "t", "KeyT");
    expect(editor.activeTool).toBe("pointer");

    editor.focus();
    expect(editor.getIsFocused()).toBe(true);
    pressKey(editor, "t", "KeyT");
    expect(editor.activeTool).toBe("text");

    editor.blur();
    expect(editor.getIsFocused()).toBe(false);
    pressKey(editor, "p", "KeyP");
    expect(editor.activeTool).toBe("text");
  });

  test("blur releases a held space-pan", () => {
    const editor = new Editor();

    editor.focus();
    editor.handleSpaceDown({
      code: "Space",
      preventDefault: () => undefined,
      target: null,
    });
    expect(editor.getState().spacePressed).toBe(true);

    editor.blur();
    expect(editor.getState().spacePressed).toBe(false);
  });
});
