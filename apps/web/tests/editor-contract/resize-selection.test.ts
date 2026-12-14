import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  createDefaultImageNode,
  createSolidAppearance,
  Editor,
} from "@punchpress/engine";

const ARIAL_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

const SCALED_TEXT_DOCUMENT = readFileSync(
  new URL("../e2e/fixtures/documents/scaled-text-node.svg", import.meta.url),
  "utf8"
);

describe("Editor.resizeSelectionFromCorner", () => {
  test("resizes a selected shape through the public corner resize command", () => {
    const editor = new Editor();

    editor.nodes.addShape({ x: 400, y: 300 }, "polygon");
    const nodeId = editor.selection.id;
    const beforeNode = nodeId ? editor.nodes.get(nodeId) : null;

    if (!(nodeId && beforeNode?.type === "shape")) {
      throw new Error("Expected a selected shape node");
    }

    const resizedNodeIds = editor.selection.transform.resizeFromCorner({
      corner: "se",
      scale: 1.5,
    });
    const afterNode = editor.nodes.get(nodeId);

    expect(resizedNodeIds).toEqual([nodeId]);
    expect(afterNode?.type).toBe("shape");
    expect(afterNode?.width).toBeGreaterThan(beforeNode.width);
    expect(afterNode?.height).toBeGreaterThan(beforeNode.height);
  });

  test("resizes a selected image through the public corner resize command", async () => {
    const editor = createRasterEditor();
    const imageNode = {
      ...createDefaultImageNode({
        height: 180,
        name: "Dropped image",
        src: "data:image/png;base64,test",
        width: 240,
      }),
      id: "image-node",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 320,
        y: 240,
      },
    };

    editor.getState().loadNodes([imageNode]);
    editor.selection.select("image-node");

    const beforeNode = editor.nodes.get("image-node");
    const beforeFrame = editor.nodes.getTransformFrame("image-node");
    const fixedCornerBefore = beforeFrame
      ? { x: beforeFrame.bounds.minX, y: beforeFrame.bounds.minY }
      : null;
    const resizedNodeIds = await editor.selection.transform.resizeFromCorner({
      corner: "se",
      scale: 1.5,
    });
    const afterNode = editor.nodes.get("image-node");
    const afterFrame = editor.nodes.getTransformFrame("image-node");

    expect(resizedNodeIds).toEqual(["image-node"]);
    expect(afterNode?.type).toBe("image");
    expect(afterNode?.width).toBeCloseTo((beforeNode?.width || 0) * 1.5, 2);
    expect(afterNode?.height).toBeCloseTo((beforeNode?.height || 0) * 1.5, 2);
    expect(afterFrame?.bounds.width).toBeCloseTo(
      (beforeFrame?.bounds.width || 0) * 1.5,
      2
    );
    expect(afterFrame?.bounds.height).toBeCloseTo(
      (beforeFrame?.bounds.height || 0) * 1.5,
      2
    );
    expect(afterFrame?.bounds.minX).toBeCloseTo(fixedCornerBefore?.x || 0, 2);
    expect(afterFrame?.bounds.minY).toBeCloseTo(fixedCornerBefore?.y || 0, 2);
  });

  test("scales retained Raster content on resize while Crop only changes visible bounds", async () => {
    const editor = createRasterEditor();
    const imageNode = {
      ...createDefaultImageNode({
        height: 180,
        name: "Dropped image",
        src: "data:image/png;base64,test",
        width: 240,
      }),
      id: "image-node",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 320,
        y: 240,
      },
    };

    editor.getState().loadNodes([imageNode]);
    editor.selection.select(imageNode.id);
    await editor.selection.transform.resizeFromCorner({
      corner: "se",
      scale: 0.5,
    });

    const resized = editor.nodes.get(imageNode.id);
    expect(resized).toMatchObject({
      baseHeight: 90,
      baseWidth: 120,
      baseX: 0,
      baseY: 0,
      height: 90,
      width: 120,
    });

    expect(editor.raster.startCrop()).toBe(true);
    editor.raster.updateCrop({ height: 60, width: 80, x: 20, y: 10 });
    expect(editor.raster.commitCrop()).toBe(true);

    expect(editor.nodes.get(imageNode.id)).toMatchObject({
      baseHeight: 90,
      baseWidth: 120,
      baseX: -20,
      baseY: -10,
      height: 60,
      width: 80,
    });
  });

  test("Undo and Redo restore ordinary Raster resize independently from Crop", async () => {
    const editor = createRasterEditor();
    const imageNode = {
      ...createDefaultImageNode({
        height: 60,
        name: "Landmark image",
        src: "data:image/png;base64,test",
        width: 80,
      }),
      id: "resize-history-image",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 320,
        y: 240,
      },
    };

    editor.getState().loadNodes([imageNode]);
    editor.selection.select(imageNode.id);
    await editor.selection.transform.resizeFromCorner({
      corner: "se",
      scale: 2,
    });

    expect(editor.nodes.get(imageNode.id)).toMatchObject({
      baseHeight: 120,
      baseWidth: 160,
      height: 120,
      width: 160,
    });
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(imageNode.id)).toMatchObject({
      baseHeight: 60,
      baseWidth: 80,
      height: 60,
      width: 80,
    });
    expect(editor.history.redo()).toBe(true);
    expect(editor.nodes.get(imageNode.id)).toMatchObject({
      baseHeight: 120,
      baseWidth: 160,
      height: 120,
      width: 160,
    });

    expect(editor.raster.startCrop()).toBe(true);
    editor.raster.updateCrop({ height: 90, width: 120, x: 20, y: 10 });
    expect(editor.raster.commitCrop()).toBe(true);
    expect(editor.nodes.get(imageNode.id)).toMatchObject({
      baseHeight: 120,
      baseWidth: 160,
      baseX: -20,
      baseY: -10,
      height: 90,
      width: 120,
    });
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(imageNode.id)).toMatchObject({
      baseHeight: 120,
      baseWidth: 160,
      baseX: 0,
      baseY: 0,
      height: 120,
      width: 160,
    });
  });

  test("previews shape box resize without rewriting width and height until commit", () => {
    const editor = new Editor();

    editor.nodes.addShape({ x: 400, y: 300 }, "polygon");
    const nodeId = editor.selection.id;
    const beforeNode = nodeId ? editor.nodes.get(nodeId) : null;
    const beforeFrame = nodeId ? editor.nodes.getTransformFrame(nodeId) : null;

    if (!(nodeId && beforeNode?.type === "shape" && beforeFrame)) {
      throw new Error("Expected a selected shape node");
    }

    const resizeSession = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: beforeFrame.bounds.minX,
        y: beforeFrame.bounds.minY,
      },
      handle: "se",
      nodeId,
    });

    const previewedNodeIds = editor.selection.transform.updateResize(
      resizeSession,
      {
        pointCanvas: {
          x: beforeFrame.bounds.maxX + 120,
          y: beforeFrame.bounds.maxY + 80,
        },
        preview: true,
      }
    );
    const previewNode = editor.nodes.get(nodeId);

    expect(previewedNodeIds).toEqual([nodeId]);
    expect(previewNode?.width).toBe(beforeNode.width);
    expect(previewNode?.height).toBe(beforeNode.height);
    expect(
      editor.selection.preview.drag?.resize?.transformFrame
    ).not.toBeNull();

    const committedNodeIds =
      editor.selection.transform.commitResize(resizeSession);
    const committedNode = editor.nodes.get(nodeId);

    expect(committedNodeIds).toEqual([nodeId]);
    expect(editor.selection.preview.drag).toBeNull();
    expect(committedNode?.width).toBeGreaterThan(beforeNode.width);
    expect(committedNode?.height).toBeGreaterThan(beforeNode.height);
  });

  test("keeps the opposite corner anchored for a loaded scaled node", async () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [{ ...ARIAL_FONT, id: "arialmt" }],
      state: "ready",
    });
    await editor.document.loadSvg(SCALED_TEXT_DOCUMENT);
    editor.selection.select("scaled-node");

    const beforeDump = editor.getDebugDump();
    const beforeNode = getDebugNode(beforeDump, "scaled-node");
    const fixedCornerBefore = getNodeCorner(beforeNode, "nw");

    const resizeSession = editor.selection.transform.beginResize({
      anchorCanvas: fixedCornerBefore,
      direction: [1, 1],
      nodeId: "scaled-node",
    });
    const resizedNodeIds = editor.selection.transform.updateResize(
      resizeSession,
      {
        scale: 1.2,
      }
    );

    const afterDump = editor.getDebugDump();
    const afterNode = getDebugNode(afterDump, "scaled-node");
    const fixedCornerAfter = getNodeCorner(afterNode, "nw");

    expect(resizedNodeIds).toEqual(["scaled-node"]);
    expect(afterDump.selection.primaryId).toBe("scaled-node");
    expect(afterNode.fontSize).toBeGreaterThan(beforeNode.fontSize);
    expect(afterNode.transform.rotation).toBe(beforeNode.transform.rotation);
    expect(fixedCornerAfter.x).toBeCloseTo(fixedCornerBefore.x, 1);
    expect(fixedCornerAfter.y).toBeCloseTo(fixedCornerBefore.y, 1);
  });

  test("keeps the opposite group anchor fixed when resizing from the lower-left corner", () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [{ ...ARIAL_FONT, id: "arialmt" }],
      state: "ready",
    });

    const firstNodeId = createTextNode(editor, {
      text: "Top right anchor",
      x: 780,
      y: 260,
    });
    const secondNodeId = createTextNode(editor, {
      text: "Bottom left",
      x: 560,
      y: 540,
    });

    editor.selection.set([firstNodeId, secondNodeId]);

    const beforeDump = editor.getDebugDump();
    const beforeBounds = beforeDump.selection.bounds;

    const resizedNodeIds = editor.selection.transform.resizeFromCorner({
      corner: "sw",
      scale: 1.2,
    });

    const afterDump = editor.getDebugDump();
    const afterBounds = afterDump.selection.bounds;

    expect(resizedNodeIds).toEqual([firstNodeId, secondNodeId]);
    expect(afterBounds?.minX).toBeLessThan(beforeBounds?.minX ?? 0);
    expect(afterBounds?.maxY).toBeGreaterThan(beforeBounds?.maxY ?? 0);
    expect(afterBounds?.maxX).toBeCloseTo(beforeBounds?.maxX ?? 0, 1);
    expect(afterBounds?.minY).toBeCloseTo(beforeBounds?.minY ?? 0, 1);
  });

  test("previews selected group resize before committing child geometry", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      {
        id: "group",
        name: "Group",
        parentId: "root",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "group",
        visible: true,
      },
      createRectanglePath("first-path", "group", 200, 160),
      createRectanglePath("second-path", "group", 360, 260),
    ]);
    editor.selection.select("group");

    expect(editor.nodes.getResizeMode("group")).toBe("children");
    expect(editor.nodes.getResizeMode("first-path")).toBe("scale");

    const beforeFrame = editor.nodes.getSelectionTransformFrame(["group"]);
    const beforeFirstPath = editor.nodes.get("first-path");
    const beforeSecondPath = editor.nodes.get("second-path");

    expect(beforeFrame).not.toBeNull();

    const resizeSession = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: beforeFrame?.bounds.minX || 0,
        y: beforeFrame?.bounds.minY || 0,
      },
      nodeIds: ["group"],
    });

    const previewedNodeIds = editor.selection.transform.updateResize(
      resizeSession,
      {
        scale: 1.4,
      }
    );
    const previewFirstPath = editor.nodes.get("first-path");
    const previewSecondPath = editor.nodes.get("second-path");

    expect(previewedNodeIds).toEqual(["group"]);
    expect(previewFirstPath?.transform.scaleX).toBe(
      beforeFirstPath?.transform.scaleX
    );
    expect(previewSecondPath?.transform.scaleX).toBe(
      beforeSecondPath?.transform.scaleX
    );
    expect(editor.selection.preview.drag?.resize?.scale).toBe(1.4);

    const committedNodeIds =
      editor.selection.transform.commitResize(resizeSession);
    const committedFirstPath = editor.nodes.get("first-path");
    const committedSecondPath = editor.nodes.get("second-path");

    expect(committedNodeIds).toEqual(["first-path", "second-path"]);
    expect(editor.selection.preview.drag).toBeNull();
    expect(committedFirstPath?.transform.scaleX).toBeCloseTo(1.4, 6);
    expect(committedSecondPath?.transform.scaleX).toBeCloseTo(1.4, 6);
  });

  test("keeps selected group frame rotated after resizing rotated descendants", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      {
        id: "group",
        name: "Group",
        parentId: "root",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
        type: "group",
        visible: true,
      },
      createRectanglePath("first-path", "group", 200, 160),
      createRectanglePath("second-path", "group", 360, 260),
    ]);
    editor.selection.select("group");

    const rotateSession = editor.selection.transform.beginRotate({
      nodeIds: ["group"],
    });

    editor.selection.transform.updateRotate(rotateSession, {
      deltaRotation: 30,
    });
    editor.selection.transform.commitRotate(rotateSession);

    const beforeFrame = editor.nodes.getSelectionTransformFrame(["group"]);

    expect(beforeFrame?.transform).toBe("rotate(30deg)");

    const resizedNodeIds = editor.selection.transform.resizeFromCorner({
      corner: "se",
      scale: 1.25,
    });
    const afterFrame = editor.nodes.getSelectionTransformFrame(["group"]);

    expect(resizedNodeIds).toEqual(["first-path", "second-path"]);
    expect(afterFrame?.transform).toBe("rotate(30deg)");
  });
});

const createTextNode = (editor, { text, x, y }) => {
  editor.nodes.addText({ x, y });
  editor.tools.textEditing.setText(text);
  editor.tools.textEditing.finalize();

  if (!editor.selection.id) {
    throw new Error("Expected a selected node after creating text");
  }

  return editor.selection.id;
};

const createRasterEditor = () =>
  new Editor({
    rasterSurface: {
      resampleSurface: async () => ({
        redo: () => undefined,
        undo: () => undefined,
      }),
      resolveSurface: () => null,
    },
  });

const createRectanglePath = (id, parentId, x, y) => ({
  closed: true,
  appearance: createSolidAppearance({
    fill: "#ffffff",
    stroke: "#000000",
    strokeWidth: 2,
  }),
  fillRule: "nonzero" as const,
  id,
  parentId,
  segments: [
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 0, y: 0 },
      pointType: "corner" as const,
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 120, y: 0 },
      pointType: "corner" as const,
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 120, y: 80 },
      pointType: "corner" as const,
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 0, y: 80 },
      pointType: "corner" as const,
    },
  ],
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x,
    y,
  },
  type: "path" as const,
  visible: true,
});

const getDebugNode = (dump, nodeId) => {
  const node = dump.nodes.find((item) => item.id === nodeId);

  if (!node) {
    throw new Error(`Missing node ${nodeId} in debug dump`);
  }

  if (!node.renderFrame) {
    throw new Error(`Missing render frame for node ${nodeId} in debug dump`);
  }

  return node;
};

const getNodeCorner = (node, corner) => {
  const localBounds = {
    maxX: node.renderFrame.bounds.maxX - node.transform.x,
    maxY: node.renderFrame.bounds.maxY - node.transform.y,
    minX: node.renderFrame.bounds.minX - node.transform.x,
    minY: node.renderFrame.bounds.minY - node.transform.y,
  };
  const center = {
    x: (localBounds.minX + localBounds.maxX) / 2,
    y: (localBounds.minY + localBounds.maxY) / 2,
  };
  const point = {
    x: corner.endsWith("e") ? localBounds.maxX : localBounds.minX,
    y: corner.startsWith("s") ? localBounds.maxY : localBounds.minY,
  };
  const offset = {
    x: (point.x - center.x) * node.transform.scaleX,
    y: (point.y - center.y) * node.transform.scaleY,
  };
  const angle = (node.transform.rotation * Math.PI) / 180;

  return {
    x:
      node.transform.x +
      center.x +
      offset.x * Math.cos(angle) -
      offset.y * Math.sin(angle),
    y:
      node.transform.y +
      center.y +
      offset.x * Math.sin(angle) +
      offset.y * Math.cos(angle),
  };
};
