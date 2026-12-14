import { afterEach, describe, expect, mock, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const globalWithWindow = globalThis as typeof globalThis & {
  window?: {
    addEventListener: (...args: unknown[]) => void;
    removeEventListener: (...args: unknown[]) => void;
    electron?: {
      editorCommands?: {
        onCommand: (...args: unknown[]) => (() => void) | undefined;
      };
    };
  };
};

const originalWindow = globalWithWindow.window;

afterEach(() => {
  globalWithWindow.window = originalWindow;
});

const createMountableEditor = () => {
  const editor = new Editor();

  editor.nodes.fonts.preload = () => undefined;
  editor.nodes.fonts.initializeLocal = () => Promise.resolve();
  return editor;
};

describe("Editor.mount", () => {
  test("adds no window listeners and skips the desktop editor command bridge", () => {
    const addEventListener = mock(() => undefined);
    const removeEventListener = mock(() => undefined);
    const onCommand = mock(() => {
      return () => undefined;
    });
    const editor = createMountableEditor();

    globalWithWindow.window = {
      addEventListener,
      electron: {
        editorCommands: {
          onCommand,
        },
      },
      removeEventListener,
    };

    editor.mount();
    editor.dispose();

    expect(onCommand).not.toHaveBeenCalled();
    expect(addEventListener).not.toHaveBeenCalled();
    expect(removeEventListener).not.toHaveBeenCalled();
  });

  test("keeps the mounted container until dispose", () => {
    const editor = createMountableEditor();
    const container = { focus: () => undefined };

    editor.mount({ container });
    expect(editor.getContainer()).toBe(container);

    editor.dispose();
    expect(editor.getContainer()).toBeNull();
  });
});
