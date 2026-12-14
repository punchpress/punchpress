import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

describe("viewport pan continuity", () => {
  test("notifies viewport presentations while document state stays buffered", () => {
    const editor = new Editor({ initialZoom: 1 });
    let presentationUpdates = 0;
    const unsubscribe = editor.viewport.subscribePresentation(() => {
      presentationUpdates += 1;
    });

    editor.viewport.setInteracting(true);
    editor.viewport.set({ x: 260, y: 180, zoom: 16 });
    editor.viewport.set({ x: 266, y: 184, zoom: 16 });
    editor.viewport.set({ x: 266, y: 184, zoom: 16 });

    expect(presentationUpdates).toBe(2);
    expect(editor.viewport.getState()).toEqual({ x: 266, y: 184, zoom: 16 });
    expect(editor.getState().viewport).toEqual({ x: 0, y: 0, zoom: 1 });

    unsubscribe();
  });

  test("repeated Space keydowns do not flush viewport state during a pan", () => {
    const editor = new Editor({ initialZoom: 1 });
    const OriginalHTMLElement = globalThis.HTMLElement;
    globalThis.HTMLElement = class {} as typeof HTMLElement;

    try {
      editor.focus();
      editor.viewport.setInteracting(true);
      editor.viewport.set({ x: 260, y: 180, zoom: 16 });
      editor.tools.handleSpaceDown({
        code: "Space",
        preventDefault: () => undefined,
        target: {},
      });

      editor.viewport.setInteracting(true);
      editor.viewport.set({ x: 266, y: 184, zoom: 16 });
      editor.tools.handleSpaceDown({
        code: "Space",
        preventDefault: () => undefined,
        repeat: true,
        target: {},
      });

      expect(editor.viewport.getState()).toEqual({ x: 266, y: 184, zoom: 16 });
      expect(editor.getState().viewport).toEqual({
        x: 260,
        y: 180,
        zoom: 16,
      });
    } finally {
      globalThis.HTMLElement = OriginalHTMLElement;
    }
  });

  test("settles buffered viewport state before explicit Hand mode renders", () => {
    const editor = new Editor({ initialZoom: 1 });

    editor.viewport.setInteracting(true);
    editor.viewport.set({ x: 260, y: 180, zoom: 16 });
    editor.tools.setActive("hand");
    editor.viewport.setInteracting(true);
    editor.viewport.set({ x: 266, y: 184, zoom: 16 });
    editor.tools.setActive("hand");

    expect(editor.tools.active).toBe("hand");
    expect(editor.viewport.getState()).toEqual({ x: 266, y: 184, zoom: 16 });
    expect(editor.getState().viewport).toEqual({
      x: 260,
      y: 180,
      zoom: 16,
    });
  });
});
