import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

describe("document thumbnails", () => {
  test("empty documents and blank artboards have no preview", () => {
    const editor = new Editor();
    expect(editor.document.getThumbnail()).toBeNull();
    editor.nodes.addArtboard({ x: 0, y: 0 });
    expect(editor.document.getThumbnail()).toBeNull();
  });

  test("frames loose artwork independently of empty artboards", () => {
    const editor = new Editor();
    editor.nodes.addArtboard({ x: 0, y: 0 });
    editor.nodes.addShape({ x: 6200, y: 300 }, "polygon");
    const svg = editor.document.getThumbnail();
    expect(svg).toContain('viewBox="0 0 280 180"');
    expect(svg).toContain("<path");
  });

  test("previews the populated artboard without changing the active selection or file", () => {
    const editor = new Editor();
    editor.nodes.addArtboard({ x: 0, y: 0 });
    editor.nodes.addArtboard({ x: 6000, y: 0 });
    editor.nodes.addShape({ x: 6300, y: 300 }, "polygon");
    const selection = editor.selection.id;
    const before = editor.document.serialize();
    const svg = editor.document.getThumbnail();
    expect(svg).toContain('viewBox="0 0 4500 5400"');
    expect(svg).toContain("<path");
    expect(editor.selection.id).toBe(selection);
    expect(editor.document.serialize()).toEqual(before);
  });
});
