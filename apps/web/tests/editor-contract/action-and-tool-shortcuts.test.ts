import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ACTIONS,
  createDefaultShapeNode,
  Editor,
  TOOL_DEFINITIONS,
} from "@punchpress/engine";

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

const KEY_CODES: Record<string, { code: string; key: string }> = {
  ";": { code: "Semicolon", key: ";" },
  "[": { code: "BracketLeft", key: "[" },
  "]": { code: "BracketRight", key: "]" },
  backspace: { code: "Backspace", key: "Backspace" },
};

// "mod+shift+z" → the keydown a user's keyboard produces for it.
const pressKbd = (editor: Editor, kbd: string) => {
  const tokens = kbd.split("+");
  const last = tokens.at(-1) ?? "";
  const { code, key } = KEY_CODES[last] ?? {
    code: `Key${last.toUpperCase()}`,
    key: last,
  };

  editor.tools.handleKeyDown({
    altKey: tokens.includes("alt"),
    code,
    ctrlKey: false,
    key,
    metaKey: tokens.includes("mod"),
    preventDefault: () => undefined,
    shiftKey: tokens.includes("shift"),
    target: null,
  });
};

const ACTION_COMMANDS = [
  "history.redo",
  "history.undo",
  "nodes.bringToFront",
  "nodes.deleteSelected",
  "nodes.duplicate",
  "nodes.group",
  "nodes.sendToBack",
  "nodes.ungroup",
  "selection.toggleSnapping",
  "selection.transform.flip",
] as const;

// Records which command each input reaches instead of running it.
const recordCommands = (editor: Editor) => {
  const calls: string[] = [];

  for (const path of ACTION_COMMANDS) {
    const segments = path.split(".");
    const methodName = segments.at(-1) ?? path;
    let target = editor as unknown as Record<string, unknown>;

    for (const segment of segments.slice(0, -1)) {
      target = target[segment] as Record<string, unknown>;
    }

    target[methodName] = (...args: unknown[]) => {
      calls.push([path, ...args.filter((arg) => arg !== undefined)].join(":"));
    };
  }

  return calls;
};

describe("action and tool shortcuts", () => {
  test("each action's kbd reaches the same command as its run", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      { ...createDefaultShapeNode("polygon"), height: 50, id: "a", width: 50 },
      { ...createDefaultShapeNode("polygon"), height: 50, id: "b", width: 50 },
    ] as never);
    editor.selection.set(["a", "b"]);
    editor.focus();
    const calls = recordCommands(editor);
    const reached = ACTIONS.map((action) => {
      calls.length = 0;
      action.run(editor);
      pressKbd(editor, action.kbd);
      return [action.id, ...calls];
    });

    expect(reached).toEqual([
      ["undo", "history.undo", "history.undo"],
      ["redo", "history.redo", "history.redo"],
      ["delete", "nodes.deleteSelected", "nodes.deleteSelected"],
      ["duplicate", "nodes.duplicate", "nodes.duplicate"],
      ["group", "nodes.group", "nodes.group"],
      ["ungroup", "nodes.ungroup", "nodes.ungroup"],
      ["bring-to-front", "nodes.bringToFront", "nodes.bringToFront"],
      ["send-to-back", "nodes.sendToBack", "nodes.sendToBack"],
      [
        "flip-horizontal",
        "selection.transform.flip:horizontal",
        "selection.transform.flip:horizontal",
      ],
      [
        "flip-vertical",
        "selection.transform.flip:vertical",
        "selection.transform.flip:vertical",
      ],
      [
        "toggle-snapping",
        "selection.toggleSnapping",
        "selection.toggleSnapping",
      ],
    ]);
  });

  test("each tool's kbd activates that tool", () => {
    // A letter shared by a tool family picks its first tool; Shift+letter
    // then cycles to the next, as in Photoshop.
    const activated = TOOL_DEFINITIONS.map((tool) => {
      const editor = new Editor();

      editor.focus();
      pressKbd(editor, tool.kbd);
      if (editor.tools.active !== tool.id) {
        pressKbd(editor, `shift+${tool.kbd}`);
      }
      return [tool.id, editor.tools.active];
    });

    expect(activated).toEqual([
      ["pointer", "pointer"],
      ["node", "node"],
      ["marquee", "marquee"],
      ["lasso", "lasso"],
      ["quickSelection", "quickSelection"],
      ["magicWand", "magicWand"],
      ["pen", "pen"],
      ["shape", "shape"],
      ["text", "text"],
      ["bucket", "bucket"],
      ["brush", "brush"],
      ["eraser", "eraser"],
      ["comment", "comment"],
      ["hand", "hand"],
    ]);
  });

  test("subscribe fires for history and default-font changes outside the store", () => {
    const editor = new Editor();
    let changes = 0;
    const unsubscribe = editor.subscribe(() => {
      changes += 1;
    });

    editor.document.markSaved();
    expect(changes).toBe(1);
    editor.nodes.fonts.setDefault({ family: "Georgia" });
    expect(changes).toBe(2);

    unsubscribe();
    editor.nodes.fonts.setDefault({ family: "Arial" });
    expect(changes).toBe(2);
  });
});
