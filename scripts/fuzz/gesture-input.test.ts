import { expect, test } from "bun:test";
import { applyAction } from "./apply";
import { makeSelectionAction } from "./generate-selection";
import { RandomSource } from "./random";
import { createSeededEditor } from "./scene";

test("a Node press edits the pressed curve and a Pointer press exits editing", () => {
  const editor = createSeededEditor(5);
  try {
    const index = editor.nodes.all.findIndex((node) => node.type === "path");
    const path = editor.nodes.all[index];
    expect(path).toBeDefined();
    applyAction(editor, { op: "node-press", index, tool: "node" });
    expect(editor.tools.pathEditing.nodeId).toBe(path.id);
    applyAction(editor, { op: "pointer-press", index, shift: false });
    expect(editor.tools.pathEditing.nodeId).toBeNull();
    expect(editor.selection.ids).toEqual([path.id]);
  } finally {
    editor.dispose();
  }
});

test("a box resize scales a shape around the opposite world corner or its center", () => {
  const editor = createSeededEditor(5, "varied");
  try {
    const target = editor.nodes.all[0];
    for (const fromCenter of [true, false]) {
      const before = editor.nodes.getWorldBounds(target.id)!;
      applyAction(editor, {
        op: "resize",
        index: 0,
        pointer: true,
        scale: 1.5,
        fromCenter,
        preserveAspectRatio: false,
      });
      const after = editor.nodes.getWorldBounds(target.id)!;
      expect(after.width).toBeCloseTo(before.width * 1.5);
      expect(after.height).toBeCloseTo(before.height * 1.5);
      expect(after.minX).toBeCloseTo(
        before.minX - (fromCenter ? before.width / 4 : 0)
      );
      expect(after.minY).toBeCloseTo(
        before.minY - (fromCenter ? before.height / 4 : 0)
      );
    }
  } finally {
    editor.dispose();
  }
});

test("a hit probe distinguishes overlapping shapes from an unsupported target", () => {
  const editor = createSeededEditor(5, "varied");
  try {
    editor.nodes.addText({ x: 500, y: 500 });
    editor.tools.textEditing.finalize();
    const checks: unknown[] = [];
    for (const index of [0, editor.nodes.all.length - 1]) {
      applyAction(editor, { op: "probe-hit", index }, (check) =>
        checks.push(check)
      );
    }
    expect(checks).toEqual([
      "overlap-hit",
      { skipped: "target is not a root shape" },
    ]);
  } finally {
    editor.dispose();
  }
});

test("generated hit probes use a predictable overlap when other shapes are nested or obscured", () => {
  const editor = createSeededEditor(5, "varied");
  try {
    editor.selection.set(editor.nodes.all.slice(2).map((node) => node.id));
    editor.nodes.group();
    const point = { x: 500, y: 500 };
    editor.nodes.addShape(point, "ellipse");
    editor.nodes.addText(point);
    editor.tools.textEditing.finalize();

    const random = new RandomSource(13);
    const checks = new Set<unknown>();
    for (let i = 0; i < 80; i++) {
      const action = makeSelectionAction(editor, random);
      if (action?.op === "probe-hit") {
        applyAction(editor, action, (check) => checks.add(check));
      }
    }
    expect(checks).toEqual(new Set(["overlap-hit"]));
  } finally {
    editor.dispose();
  }
});
