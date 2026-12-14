import { describe, expect, test } from "bun:test";
import { Editor, isPunchPressSvg, parseSvgDocument } from "@punchpress/engine";
import {
  PUNCH_SVG_COMMENT,
  PUNCH_SVG_NAMESPACE,
} from "@punchpress/punch-schema";

describe("SVG dual-layer recipe round-trip", () => {
  test("isPunchPressSvg distinguishes PunchPress SVGs from plain SVGs", () => {
    expect(isPunchPressSvg("<svg></svg>")).toBe(false);
    expect(isPunchPressSvg("")).toBe(false);
    expect(
      isPunchPressSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:punch="${PUNCH_SVG_NAMESPACE}"></svg>`
      )
    ).toBe(true);
  });

  test("exportDocument emits top-of-file comment and inline punch:* attrs without legacy metadata blob", async () => {
    const editor = new Editor();
    editor.tools.setNextShapeKind("star");
    editor.nodes.addShape({ x: 480, y: 360 });

    const svg = await editor.document.export();

    expect(svg).toContain(`<!--${PUNCH_SVG_COMMENT}-->`);
    expect(svg).toContain(`xmlns:punch="${PUNCH_SVG_NAMESPACE}"`);
    expect(svg).not.toContain("<punchpress-document");

    const parsed = await parseSvgDocument(svg);
    expect(parsed.isPunchPressSvg).toBe(true);
    expect(parsed.nodes).toHaveLength(1);
    expect(parsed.nodes[0]).toMatchObject({
      shape: "star",
      type: "shape",
    });
  });

  test("text node with special XML characters and newlines round-trips without corruption", async () => {
    const editor = new Editor();
    const originalText = 'Hello & <world> "quoted"\nSecond line\tTabbed';
    editor.nodes.addText({ x: 300, y: 200 });
    const textNodeId = editor.nodes.all[0].id;
    editor.nodes.update(textNodeId, { text: originalText });

    const svg = await editor.document.saveSvgAsync();
    const reopened = new Editor();
    await reopened.document.loadSvg(svg);

    const restored = reopened.nodes.get(textNodeId);
    expect(restored?.type).toBe("text");
    expect(restored?.type === "text" ? restored.text : null).toBe(originalText);
  });
});
