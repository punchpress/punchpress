import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

describe("Editor node placement", () => {
  test("click placement uses an ergonomic shape size for the visible viewport", () => {
    const editor = new Editor();

    editor.hostRef = {
      getBoundingClientRect: () => ({
        height: 800,
        width: 1000,
      }),
    };
    editor.viewerRef = {
      getScrollLeft: () => 0,
      getScrollTop: () => 0,
    };

    editor.nodes.addShape({ x: 120, y: 240 }, "polygon");

    expect(editor.selection.node).toMatchObject({
      height: 130,
      shape: "polygon",
      type: "shape",
      width: 200,
    });
  });

  test("click placement uses an ergonomic shape size inside an artboard", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    editor.nodes.addShape({ x: 120, y: 240 }, "polygon");

    expect(editor.selection.node).toMatchObject({
      height: 580,
      shape: "polygon",
      type: "shape",
      width: 900,
    });
  });

  test("click placement ignores hidden artboards when assigning a parent", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      {
        background: "#ffffff",
        height: 5400,
        id: "artboard-1",
        locked: false,
        name: "Artboard 1",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "artboard",
        visible: false,
        width: 4500,
      },
    ]);

    editor.nodes.addShape({ x: 120, y: 240 }, "polygon");

    expect(editor.selection.node).toMatchObject({
      parentId: "root",
      type: "shape",
    });
  });

  test("click placement keeps the default shape size", () => {
    const editor = new Editor();

    editor.tools.setActive("shape");

    const session = editor.nodes.beginPlacement({
      point: { x: 120, y: 240 },
      shape: "polygon",
      type: "shape",
    });

    expect(session).not.toBeNull();

    session?.complete({
      dragDistancePx: 0,
      point: { x: 120, y: 240 },
    });

    expect(editor.tools.active).toBe("pointer");
    expect(editor.selection.node).toMatchObject({
      height: 180,
      shape: "polygon",
      type: "shape",
      width: 280,
    });
    expect(editor.selection.node?.transform).toMatchObject({
      x: 120,
      y: 240,
    });
  });

  test("drag placement sizes the shape from the dragged box", () => {
    const editor = new Editor();

    editor.tools.setActive("shape");

    const session = editor.nodes.beginPlacement({
      point: { x: 150, y: 200 },
      shape: "polygon",
      type: "shape",
    });

    expect(session).not.toBeNull();
    expect(editor.nodes.all).toHaveLength(0);

    session?.update({
      dragDistancePx: 2,
      point: { x: 151, y: 201 },
    });

    expect(editor.nodes.all).toHaveLength(0);

    session?.update({
      dragDistancePx: 120,
      point: { x: 360, y: 420 },
    });

    expect(editor.nodes.all).toHaveLength(1);

    session?.complete({
      dragDistancePx: 120,
      point: { x: 360, y: 420 },
    });

    expect(editor.tools.active).toBe("pointer");
    expect(editor.selection.node).toMatchObject({
      height: 220,
      shape: "polygon",
      type: "shape",
      width: 210,
    });
    expect(editor.selection.node?.transform).toMatchObject({
      x: 255,
      y: 310,
    });
  });

  test("drag placement keeps the placed shape centered inside the dragged box", () => {
    const editor = new Editor();

    editor.tools.setActive("shape");

    const session = editor.nodes.beginPlacement({
      point: { x: 360, y: 420 },
      shape: "ellipse",
      type: "shape",
    });

    expect(session).not.toBeNull();

    session?.update({
      dragDistancePx: 120,
      point: { x: 150, y: 200 },
    });
    session?.complete({
      dragDistancePx: 120,
      point: { x: 150, y: 200 },
    });

    expect(editor.selection.node).toMatchObject({
      height: 220,
      shape: "ellipse",
      type: "shape",
      width: 210,
    });
    expect(editor.selection.node?.transform).toMatchObject({
      x: 255,
      y: 310,
    });
  });

  test("holding shift during drag placement locks the shape to a square", () => {
    const editor = new Editor();

    editor.tools.setActive("shape");

    const session = editor.nodes.beginPlacement({
      point: { x: 150, y: 200 },
      shape: "polygon",
      type: "shape",
    });

    expect(session).not.toBeNull();

    session?.update({
      dragDistancePx: 120,
      point: { x: 360, y: 420 },
      preserveAspectRatio: true,
    });
    session?.complete({
      dragDistancePx: 120,
      point: { x: 360, y: 420 },
      preserveAspectRatio: true,
    });

    expect(editor.selection.node).toMatchObject({
      height: 220,
      shape: "polygon",
      type: "shape",
      width: 220,
    });
    expect(editor.selection.node?.transform).toMatchObject({
      x: 260,
      y: 310,
    });
  });

  test("click placement creates and selects a standalone path node", () => {
    const editor = new Editor();

    editor.tools.setActive("pen");

    const session = editor.nodes.beginPlacement({
      point: { x: 180, y: 260 },
      type: "vector",
    });

    expect(session).not.toBeNull();
    expect(editor.nodes.all).toHaveLength(0);

    session?.complete({
      dragDistancePx: 0,
      point: { x: 180, y: 260 },
    });

    expect(editor.tools.active).toBe("pointer");
    expect(editor.selection.node).toMatchObject({
      type: "path",
    });
    expect(editor.selection.ids).toEqual([editor.selection.id]);
    expect(editor.selection.node?.transform).toMatchObject({
      x: 180,
      y: 260,
    });
  });
});
