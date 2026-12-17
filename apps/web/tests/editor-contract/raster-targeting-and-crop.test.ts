import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultEmptyNode,
  createDefaultGroupNode,
  createDefaultImageNode,
  createDefaultNode,
  createDefaultShapeNode,
  createRasterOperationRecorder,
  createRasterStroke,
  Editor,
  getNodeWorldPoint,
  type RasterTarget,
} from "@punchpress/engine";

const IMAGE_SOURCE = "data:image/png;base64,existing";
const getImageBounds = (node: { height: number; width: number }) => ({
  height: node.height,
  maxX: node.width,
  maxY: node.height,
  minX: 0,
  minY: 0,
  width: node.width,
});

const createImage = (id: string, overrides: Record<string, unknown> = {}) => ({
  ...createDefaultImageNode({
    height: 100,
    src: IMAGE_SOURCE,
    width: 100,
  }),
  id,
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x: 100,
    y: 100,
  },
  ...overrides,
});

const createFrame = (id: string, overrides: Record<string, unknown> = {}) => ({
  ...createDefaultArtboardNode(),
  height: 400,
  id,
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x: 0,
    y: 0,
  },
  width: 500,
  ...overrides,
});

describe("Raster targeting", () => {
  test("resident Canvas retains Frame bounds and occluded source pixels", () => {
    const editor = new Editor();
    const frame = createFrame("frame");
    const raster = createImage("raster", {
      baseHeight: 60,
      baseWidth: 80,
      height: 60,
      parentId: frame.id,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 450,
        y: 380,
      },
      width: 80,
    });

    editor.getState().loadNodes([frame, raster]);

    expect(editor.raster.getSurfaceBounds(raster.id)).toEqual({
      height: 440,
      width: 530,
      x: -450,
      y: -380,
    });
  });

  test("a failed resident Canvas decode reverts the Stroke and releases its target", async () => {
    const editor = new Editor({
      rasterSurface: {
        ensureSurface: () => Promise.reject(new Error("decode failed")),
        resolveSurface: () => null,
      },
    });
    const frame = createFrame("frame");

    editor.nodes.insert([frame]);
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchNodePointerDown({
      node: frame,
      point: { x: 50, y: 50 },
    });

    await expect(session?.ready).rejects.toThrow("decode failed");

    expect(
      editor.nodes.all.filter((node) => node.type === "image")
    ).toHaveLength(0);
    expect(editor.rasterStrokeRuntime.hasActiveSession()).toBe(false);
  });

  test("rejects an invalid append batch before advancing Dab state", () => {
    const recorder = createRasterOperationRecorder();
    const stroke = createRasterStroke({
      operation: "paint",
      point: { x: 0, y: 5 },
      settings: {
        color: "#000000",
        hardness: 1,
        opacity: 1,
        size: 2,
        smoothing: 0,
        spacing: 1,
        tip: { kind: "round" },
      },
      surface: recorder,
      target: {
        bounds: { height: 10, width: 100, x: 0, y: 0 },
        id: "raster",
        pixelSize: { height: 10, width: 100 },
      },
    });

    expect(() =>
      stroke.append([
        { x: 10, y: 5 },
        { x: Number.NaN, y: 5 },
      ])
    ).toThrow();
    stroke.append([{ x: 20, y: 5 }]);
    stroke.commit();

    expect(recorder.commits[0]?.dabs.map((dab) => dab.center.x)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20,
    ]);
  });

  test("active writable Raster stays locked and allocates only after intersection", async () => {
    const recorders = new Map([
      ["raster-a", createRasterOperationRecorder()],
      ["raster-b", createRasterOperationRecorder()],
    ]);
    const resolvedTargets: RasterTarget[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (target: RasterTarget) => {
          resolvedTargets.push(structuredClone(target));
          return recorders.get(target.id) || null;
        },
      },
    });
    const rasterA = createImage("raster-a");
    const rasterB = createImage("raster-b", {
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 300,
        y: 100,
      },
    });

    editor.nodes.insert([rasterA, rasterB]);
    editor.selection.select(rasterA.id);
    editor.selection.clear();
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchNodePointerDown({
      node: rasterB,
      point: { x: 50, y: 125 },
    });

    expect(session).not.toBeNull();
    expect(resolvedTargets).toHaveLength(0);
    editor.selection.select(rasterB.id);
    session?.update({ point: { x: 150, y: 125 } });
    await session?.complete({ point: { x: 1_000_000, y: 125 } });

    expect(resolvedTargets.map((target) => target.id)).toEqual(["raster-a"]);
    expect(recorders.get("raster-a")?.commits).toHaveLength(1);
    expect(recorders.get("raster-b")?.commits).toHaveLength(0);
    expect(recorders.get("raster-a")?.commits[0]?.dabs.length).toBeLessThan(
      200
    );
    expect(
      recorders
        .get("raster-a")
        ?.commits[0]?.dabs.every((dab) => Math.abs(dab.center.x) <= 200)
    ).toBe(true);
  });

  test("completed Raster sessions are idempotent", async () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => recorder,
      },
    });
    const raster = createImage("raster");

    editor.nodes.insert([raster]);
    editor.selection.select(raster.id);
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: 125, y: 125 },
    });

    expect(session).not.toBeNull();
    const firstCommit = session?.complete({ point: { x: 150, y: 150 } });
    const repeatedCommit = session?.complete({ point: { x: 175, y: 175 } });

    await Promise.all([firstCommit, repeatedCommit]);
    expect(() => session?.cancel()).not.toThrow();
    expect(recorder.commits).toHaveLength(1);
  });

  test("cancelled Raster sessions are idempotent", () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => recorder,
      },
    });
    const raster = createImage("raster");

    editor.nodes.insert([raster]);
    editor.selection.select(raster.id);
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: 125, y: 125 },
    });

    expect(session).not.toBeNull();
    session?.cancel();
    expect(() => session?.cancel()).not.toThrow();
    expect(() =>
      session?.complete({ point: { x: 150, y: 150 } })
    ).not.toThrow();
    expect(recorder.commits).toHaveLength(0);
  });

  test("outside-only Raster gesture is allocation-free and leaves no history", async () => {
    const recorder = createRasterOperationRecorder();
    let resolveCount = 0;
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => {
          resolveCount += 1;
          return recorder;
        },
      },
    });
    const raster = createImage("raster");

    editor.nodes.insert([raster]);
    editor.selection.clear();
    editor.history.reset();
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: -1_000_000, y: -1_000_000 },
    });

    session?.update({ point: { x: -500_000, y: -500_000 } });
    await session?.complete({ point: { x: -250_000, y: -250_000 } });

    expect(session).not.toBeNull();
    expect(resolveCount).toBe(0);
    expect(recorder.commits).toHaveLength(0);
    expect(editor.nodes.get(raster.id)).toEqual(raster);
    expect(editor.history.canUndo).toBe(false);
  });

  test("active Frame creates one Raster only when an outside gesture intersects", async () => {
    const recorder = createRasterOperationRecorder();
    let resolveCount = 0;
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => {
          resolveCount += 1;
          return recorder;
        },
      },
    });
    const frame = createFrame("frame", { height: 100, width: 100 });
    const unrelated = {
      ...createDefaultShapeNode(),
      id: "other",
    };

    editor.nodes.insert([frame, unrelated]);
    editor.selection.select(frame.id);
    editor.selection.clear();
    editor.history.reset();
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: -500, y: 50 },
    });

    session?.update({ point: { x: -100, y: 50 } });

    expect(editor.nodes.all).toEqual([frame, unrelated]);
    expect(resolveCount).toBe(0);
    expect(editor.history.canUndo).toBe(false);

    session?.update({ point: { x: 50, y: 50 } });

    const raster = editor.nodes.all.find((node) => node.type === "image");
    expect(raster).toMatchObject({
      parentId: frame.id,
      type: "image",
    });
    expect(editor.nodes.activeLayerId).toBe(raster?.id);
    expect(resolveCount).toBe(1);

    await session?.complete({ point: { x: 80, y: 50 } });

    expect(recorder.commits).toHaveLength(1);
    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect(editor.history.canUndo).toBe(true);
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.all).toEqual([frame, unrelated]);
    expect(editor.nodes.activeLayerId).toBe(frame.id);

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 24, y: 24 } })
      ?.complete({ point: { x: 60, y: 24 } });
    expect(recorder.commits).toHaveLength(2);
    expect(editor.nodes.activeLayer?.parentId).toBe(frame.id);
  });

  test("Undo and Redo keep painting on the intended layer in a populated Frame", async () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: { resolveSurface: () => recorder },
    });
    const frame = createFrame("frame");
    const sibling = {
      ...createDefaultShapeNode(),
      id: "shape",
      parentId: frame.id,
    };
    editor.nodes.insert([frame, sibling]);
    editor.selection.select(frame.id);
    editor.tools.setActive("brush");
    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 20, y: 20 } })
      ?.complete({ point: { x: 40, y: 20 } });
    const painted = editor.nodes.activeLayerId;
    expect(editor.nodes.activeLayer?.type).toBe("image");

    editor.history.undo();
    expect(editor.nodes.activeLayerId).toBe(frame.id);
    editor.history.redo();
    expect(editor.nodes.activeLayerId).toBe(painted);
    editor.history.undo();
    editor.selection.select(sibling.id);
    editor.history.redo();
    expect(editor.nodes.activeLayerId).toBe(sibling.id);
  });

  test("a second Frame stroke expands the same Raster beyond its initial content bounds", async () => {
    const recorder = createRasterOperationRecorder();
    const resolvedTargets: RasterTarget[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (target: RasterTarget) => {
          resolvedTargets.push(structuredClone(target));
          return recorder;
        },
      },
    });
    const frame = createFrame("frame", { height: 300, width: 400 });

    editor.nodes.insert([frame]);
    editor.selection.select(frame.id);
    editor.tools.setActive("brush");

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 40, y: 40 } })
      ?.complete({ point: { x: 50, y: 50 } });

    const raster = editor.nodes.all.find((node) => node.type === "image");

    expect(raster).toBeDefined();
    expect(raster?.width).toBeLessThan(200);
    expect(raster?.height).toBeLessThan(200);
    expect(
      editor.raster.getTargetState({
        point: { x: 320, y: 240 },
        tool: "brush",
      })
    ).toMatchObject({
      enabled: true,
      kind: "existing",
      nodeId: raster?.id,
    });

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 320, y: 240 } })
      ?.complete({ point: { x: 330, y: 250 } });

    expect(
      editor.nodes.all.filter((node) => node.type === "image")
    ).toHaveLength(1);
    expect(editor.nodes.activeLayerId).toBe(raster?.id);
    expect(resolvedTargets).toHaveLength(2);
    expect(recorder.commits).toHaveLength(2);
    expect(recorder.commits[1]?.context.target.id).toBe(raster?.id);
  });

  test("a Frame remains the writable domain when child content moves beyond it", async () => {
    const recorder = createRasterOperationRecorder();
    const targets: RasterTarget[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (target: RasterTarget) => {
          targets.push(structuredClone(target));
          return recorder;
        },
      },
    });
    const frame = createFrame("frame");
    const raster = createImage("raster", {
      parentId: frame.id,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 600,
        y: 100,
      },
    });

    editor.nodes.insert([frame, raster]);
    editor.selection.select(raster.id);
    editor.tools.setActive("brush");

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 40, y: 40 } })
      ?.complete({ point: { x: 50, y: 50 } });

    expect(targets).toHaveLength(1);
    expect(targets[0]).toMatchObject({
      bounds: {
        height: 400,
        width: 700,
        x: -600,
        y: -100,
      },
      id: raster.id,
      writableBounds: {
        height: 400,
        width: 500,
        x: -600,
        y: -100,
      },
    });
    expect(recorder.commits).toHaveLength(1);

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 700, y: 40 } })
      ?.complete({ point: { x: 710, y: 50 } });

    expect(targets).toHaveLength(1);
    expect(recorder.commits).toHaveLength(1);
  });

  test("an uncropped Raster can grow again after moving to a larger Frame", () => {
    const editor = new Editor();
    const small = createFrame("small", { width: 100, height: 100 });
    const large = createFrame("large");
    const image = createImage("image", {
      parentId: small.id,
      transform: small.transform,
    });
    editor.nodes.insert([small, large, image]);
    editor.nodes.moveToParent(image.id, "root");
    expect(editor.raster.getWritableBounds(image.id)?.width).toBe(small.width);
    editor.nodes.moveToParent(image.id, large.id);
    expect(editor.raster.getWritableBounds(image.id)?.width).toBe(large.width);
  });

  test("detaching a Frame Raster retains a finite Frame-sized writable canvas", async () => {
    const recorder = createRasterOperationRecorder();
    const targets: RasterTarget[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (target: RasterTarget) => {
          targets.push(structuredClone(target));
          return recorder;
        },
      },
    });
    const frame = createFrame("frame");
    const raster = createImage("raster", {
      baseHeight: 60,
      baseWidth: 80,
      height: 60,
      parentId: frame.id,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 100,
        y: 80,
      },
      width: 80,
    });

    editor.nodes.insert([frame, raster]);
    editor.selection.select(raster.id);
    editor.nodes.moveToParent(raster.id, "root", null);

    expect(editor.nodes.get(raster.id)).toMatchObject({
      parentId: "root",
      writableHeight: 400,
      writableWidth: 500,
      writableX: -100,
      writableY: -80,
    });

    editor.selection.select(raster.id);
    editor.tools.setActive("brush");
    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 20, y: 20 } })
      ?.complete({ point: { x: 30, y: 30 } });

    expect(targets[0]).toMatchObject({
      bounds: {
        height: 400,
        width: 500,
        x: -100,
        y: -80,
      },
      id: raster.id,
      writableBounds: {
        height: 400,
        width: 500,
        x: -100,
        y: -80,
      },
      writablePolygon: [
        { x: -100, y: -80 },
        { x: 400, y: -80 },
        { x: 400, y: 320 },
        { x: -100, y: 320 },
      ],
    });
    expect(recorder.commits).toHaveLength(1);

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 700, y: 20 } })
      ?.complete({ point: { x: 710, y: 30 } });

    expect(targets).toHaveLength(1);
    expect(recorder.commits).toHaveLength(1);
  });

  test("an imported standalone Raster uses its image canvas as writable bounds", async () => {
    const recorder = createRasterOperationRecorder();
    const targets: RasterTarget[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (target: RasterTarget) => {
          targets.push(structuredClone(target));
          return recorder;
        },
      },
    });
    const raster = createImage("raster");

    editor.nodes.insert([raster]);
    editor.selection.select(raster.id);
    editor.tools.setActive("brush");

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 120, y: 120 } })
      ?.complete({ point: { x: 130, y: 130 } });

    expect(targets[0]).toMatchObject({
      bounds: { height: 100, width: 100, x: 0, y: 0 },
      id: raster.id,
      writableBounds: { height: 100, width: 100, x: 0, y: 0 },
      writablePolygon: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
    });
    expect(recorder.commits).toHaveLength(1);

    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 300, y: 120 } })
      ?.complete({ point: { x: 310, y: 130 } });

    expect(targets).toHaveLength(1);
    expect(recorder.commits).toHaveLength(1);
  });

  test("a cropped Raster retains its full source allocation behind writable bounds", async () => {
    const recorder = createRasterOperationRecorder();
    const targets: RasterTarget[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (nextTarget: RasterTarget) => {
          targets.push(structuredClone(nextTarget));
          return recorder;
        },
      },
    });
    const raster = createImage("cropped-raster", {
      baseHeight: 80,
      baseWidth: 100,
      baseX: -20,
      baseY: -10,
      height: 40,
      width: 50,
      writableHeight: 40,
      writableWidth: 50,
      writableX: 0,
      writableY: 0,
    });

    editor.nodes.insert([raster]);
    editor.selection.select(raster.id);
    editor.tools.setActive("brush");
    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 120, y: 120 } })
      ?.complete({ point: { x: 130, y: 120 } });

    expect(targets[0]).toMatchObject({
      bounds: { height: 80, width: 100, x: -20, y: -10 },
      pixelSize: { height: 80, width: 100 },
      writableBounds: { height: 40, width: 50, x: 0, y: 0 },
    });
  });

  test("canceling headless Frame materialization restores state and retires the session", () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => recorder,
      },
    });
    const frame = createFrame("frame", { height: 100, width: 100 });
    const unrelated = {
      ...createDefaultShapeNode(),
      id: "other",
    };

    editor.nodes.insert([frame, unrelated]);
    editor.selection.select(frame.id);
    editor.selection.clear();
    editor.history.reset();
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: -100, y: 50 },
    });

    session?.update({ point: { x: 50, y: 50 } });

    expect(editor.nodes.all.some((node) => node.type === "image")).toBe(true);
    expect(editor.tools.current.hasActiveSession()).toBe(true);

    session?.cancel();

    expect(editor.nodes.all).toEqual([frame, unrelated]);
    expect(editor.nodes.activeLayerId).toBe(frame.id);
    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect(recorder.commits).toHaveLength(0);
    expect(editor.history.canUndo).toBe(false);
  });

  test("New layer in the active Frame materializes on the first brush intersection", async () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => recorder,
      },
    });
    const frame = createFrame("frame", { height: 100, width: 100 });
    editor.nodes.insert([frame]);
    editor.selection.select(frame.id);
    const emptyId = editor.nodes.addEmptyLayer();
    const empty = editor.nodes.get(emptyId);
    expect(empty).toMatchObject({ parentId: frame.id, type: "empty" });
    editor.selection.clear();
    editor.history.reset();
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: -500, y: 50 },
    });

    expect(editor.nodes.get(emptyId)?.type).toBe("empty");

    session?.update({ point: { x: 50, y: 50 } });
    await session?.complete({ point: { x: 80, y: 50 } });

    expect(editor.nodes.get(emptyId)).toMatchObject({
      id: emptyId,
      parentId: frame.id,
      type: "image",
    });
    expect(recorder.commits).toHaveLength(1);
    expect(editor.tools.current.hasActiveSession()).toBe(false);
    expect(editor.history.canUndo).toBe(true);
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(emptyId)).toEqual(empty);
    expect(editor.history.canUndo).toBe(false);
  });

  test("only approved active layers can target Brush", () => {
    const editor = new Editor();
    const frame = createFrame("frame");
    const empty = {
      ...createDefaultEmptyNode(),
      id: "empty",
      name: "Ink",
      opacity: 0.4,
      parentId: frame.id,
      visible: true,
    };
    const shape = {
      ...createDefaultShapeNode(),
      id: "shape",
      parentId: frame.id,
    };

    editor.nodes.insert([frame, empty, shape]);

    editor.selection.set([]);
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toMatchObject({ enabled: true, frameId: frame.id, kind: "create" });
    expect(
      editor.raster.getTargetState({
        point: { x: 800, y: 800 },
        tool: "brush",
      })
    ).toMatchObject({ enabled: true, frameId: frame.id, kind: "create" });

    editor.selection.select(frame.id);
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toMatchObject({ enabled: true, frameId: frame.id, kind: "create" });
    expect(
      editor.raster.getTargetState({
        point: { x: 800, y: 800 },
        tool: "brush",
      })
    ).toMatchObject({ enabled: true, frameId: frame.id, kind: "create" });

    editor.selection.select(empty.id);
    expect(editor.nodes.getFrame(empty.id)).toBeNull();
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toMatchObject({
      enabled: true,
      frameId: frame.id,
      kind: "materialize",
      nodeId: empty.id,
    });
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "eraser" })
    ).toEqual({ enabled: false, kind: "invalid" });
    expect(
      editor.raster.getTargetState({
        point: { x: 800, y: 800 },
        tool: "brush",
      })
    ).toMatchObject({
      enabled: true,
      frameId: frame.id,
      kind: "materialize",
      nodeId: empty.id,
    });

    editor.getState().updateNodeById(empty.id, (node) => ({
      ...node,
      locked: true,
    }));
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    editor.selection.select(shape.id);
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    editor.selection.set([empty.id, shape.id]);
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });
  });

  test("empty and incompatible active layers keep Brush disabled", () => {
    const editor = new Editor();

    expect(editor.nodes.activeLayerId).toBeNull();
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    const shape = {
      ...createDefaultShapeNode(),
      id: "shape",
    };
    editor.nodes.insert([shape]);
    editor.selection.clear();

    expect(editor.nodes.activeLayerId).toBe(shape.id);
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    const text = {
      ...createDefaultNode(),
      id: "text",
    };
    editor.nodes.insert([text]);
    editor.selection.clear();

    expect(editor.nodes.activeLayerId).toBe(text.id);
    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    const raster = createImage("raster");
    editor.nodes.insert([raster]);
    editor.selection.clear();
    editor.getState().updateNodeById(raster.id, { visible: false });

    expect(editor.nodes.activeLayerId).toBe(raster.id);
    expect(
      editor.raster.getTargetState({ point: { x: 120, y: 120 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    editor.getState().updateNodeById(raster.id, {
      locked: true,
      visible: true,
    });

    expect(
      editor.raster.getTargetState({ point: { x: 120, y: 120 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });
  });

  test("cleared selection never retargets from a locked active Frame", () => {
    const editor = new Editor();
    const writableFrame = createFrame("writable-frame");
    const lockedFrame = createFrame("locked-frame", { locked: true });

    editor.nodes.insert([writableFrame, lockedFrame]);
    editor.selection.clear();

    expect(
      editor.raster.getTargetState({ point: { x: 50, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    editor.selection.select(writableFrame.id);
    editor.selection.clear();

    expect(
      editor.raster.getTargetState({
        point: { x: 800, y: 800 },
        tool: "brush",
      })
    ).toMatchObject({
      enabled: true,
      frameId: writableFrame.id,
      kind: "create",
    });
  });

  test("hidden Rasters and Rasters inside locked Frames are not writable", () => {
    const editor = new Editor();
    const frame = createFrame("frame", { locked: true });
    const image = createImage("raster", { parentId: frame.id });

    editor.nodes.insert([frame, image]);
    editor.selection.select(image.id);

    expect(
      editor.raster.getTargetState({ point: { x: 120, y: 120 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });

    editor.getState().updateNodeById(frame.id, (node) => ({
      ...node,
      locked: false,
    }));
    editor.getState().updateNodeById(image.id, (node) => ({
      ...node,
      visible: false,
    }));

    expect(
      editor.raster.getTargetState({ point: { x: 120, y: 120 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });
  });

  test("nested Rasters inherit owning Frame bounds and ancestor locks", () => {
    let target: RasterTarget | null = null;
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (nextTarget: RasterTarget) => {
          target = structuredClone(nextTarget);
          return createRasterOperationRecorder();
        },
      },
    });
    const frame = createFrame("frame", { height: 100, width: 100 });
    const group = {
      ...createDefaultGroupNode(),
      id: "group",
      locked: false,
      parentId: frame.id,
    };
    const image = createImage("raster", {
      parentId: group.id,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 50,
        y: 0,
      },
    });

    editor.nodes.insert([frame, group, image]);
    editor.selection.setFocusedGroup(group.id);
    editor.selection.select(image.id);

    expect(
      editor.raster.getTargetState({ point: { x: 80, y: 50 }, tool: "brush" })
    ).toMatchObject({ enabled: true, kind: "existing", nodeId: image.id });
    editor.tools.setActive("brush");
    editor.tools
      .dispatchNodePointerDown({ node: image, point: { x: 80, y: 50 } })
      ?.cancel();
    expect(target?.writableBounds).toEqual({
      height: 100,
      width: 100,
      x: -50,
      y: 0,
    });

    editor.getState().updateNodeById(group.id, (node) => ({
      ...node,
      locked: true,
    }));

    expect(
      editor.raster.getTargetState({ point: { x: 80, y: 50 }, tool: "brush" })
    ).toEqual({ enabled: false, kind: "invalid" });
  });

  test("clips a Frame child target to its Frame before Dab work", async () => {
    const recorder = createRasterOperationRecorder();
    let target: RasterTarget | null = null;
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (nextTarget: RasterTarget) => {
          target = structuredClone(nextTarget);
          return recorder;
        },
      },
    });
    const frame = createFrame("frame", { height: 100, width: 100 });
    const image = createImage("raster", {
      height: 100,
      parentId: frame.id,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 50,
        y: 0,
      },
      width: 100,
    });

    editor.nodes.insert([frame, image]);
    editor.selection.select(image.id);
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchNodePointerDown({
      node: image,
      point: { x: -1_000_000, y: 50 },
    });

    session?.update({ point: { x: 1_000_000, y: 50 } });
    await session?.complete({ point: { x: 1_000_000, y: 50 } });

    expect(target).toMatchObject({
      bounds: { height: 100, width: 150, x: -50, y: 0 },
      writableBounds: { height: 100, width: 100, x: -50, y: 0 },
    });
    const dabs = recorder.commits[0]?.dabs || [];
    expect(dabs.length).toBeGreaterThan(0);
    expect(dabs.length).toBeLessThan(200);
    expect(dabs.every((dab) => dab.center.x >= -62 && dab.center.x <= 62)).toBe(
      true
    );
  });

  test("does not allocate for a rotated Raster gesture outside its Frame polygon", async () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => recorder,
      },
    });
    const frame = createFrame("frame", { height: 100, width: 100 });
    const image = createImage("raster", {
      parentId: frame.id,
      transform: {
        rotation: 45,
        scaleX: 1,
        scaleY: 1,
        x: 50,
        y: 0,
      },
    });
    const outsideFramePoint = getNodeWorldPoint(image, getImageBounds(image), {
      x: 80,
      y: 0,
    });

    editor.nodes.insert([frame, image]);
    editor.selection.select(image.id);
    editor.tools.setActive("brush");
    await editor.tools
      .dispatchNodePointerDown({ node: image, point: outsideFramePoint })
      ?.complete({ point: outsideFramePoint });

    expect(recorder.commits).toHaveLength(0);
  });
});

describe("Raster Crop", () => {
  test("committing an untouched oversized Raster is a no-op", () => {
    const editor = new Editor();
    const image = createImage("raster", {
      height: 10_000,
      width: 20_000,
    });

    editor.nodes.insert([image]);
    editor.history.reset();
    editor.selection.select(image.id);

    expect(editor.raster.startCrop()).toBe(true);
    expect(editor.raster.commitCrop()).toBe(false);
    expect(editor.nodes.get(image.id)).toEqual(image);
    expect(editor.history.canUndo).toBe(false);
  });

  test("trims and re-expands retained pixels without moving them", () => {
    const editor = new Editor();
    const image = createImage("raster", {
      baseHeight: 80,
      baseWidth: 80,
      baseX: 10,
      baseY: 10,
      height: 100,
      transform: {
        rotation: 25,
        scaleX: 1.5,
        scaleY: 1.5,
        x: 200,
        y: 300,
      },
      width: 100,
    });

    editor.nodes.insert([image]);
    editor.selection.select(image.id);
    const beforePixelAnchor = getNodeWorldPoint(image, getImageBounds(image), {
      x: image.baseX,
      y: image.baseY,
    });

    expect(editor.raster.startCrop()).toBe(true);
    editor.raster.updateCrop({ height: 60, width: 70, x: 20, y: 15 });
    expect(editor.raster.commitCrop()).toBe(true);

    const cropped = editor.nodes.get(image.id);
    expect(cropped).toMatchObject({
      baseHeight: 80,
      baseWidth: 80,
      baseX: -10,
      baseY: -5,
      height: 60,
      width: 70,
    });
    expect(cropped?.transform.rotation).toBe(25);
    expect(cropped?.transform.scaleX).toBe(1.5);
    expect(cropped?.transform.scaleY).toBe(1.5);
    const afterPixelAnchor = getNodeWorldPoint(
      cropped,
      getImageBounds(cropped),
      {
        x: cropped.baseX,
        y: cropped.baseY,
      }
    );
    expect(afterPixelAnchor.x).toBeCloseTo(beforePixelAnchor.x, 2);
    expect(afterPixelAnchor.y).toBeCloseTo(beforePixelAnchor.y, 2);

    expect(editor.raster.startCrop()).toBe(true);
    editor.raster.updateCrop({ height: 100, width: 120, x: -30, y: -20 });
    editor.raster.commitCrop();

    expect(editor.nodes.get(image.id)).toMatchObject({
      baseHeight: 80,
      baseWidth: 80,
      baseX: 20,
      baseY: 15,
      height: 100,
      writableHeight: 100,
      writableWidth: 120,
      writableX: 0,
      writableY: 0,
      width: 120,
    });
  });

  test("Brush and Eraser leave pixels outside a Frame layer's crop untouched", async () => {
    const recorder = createRasterOperationRecorder();
    const editor = new Editor({
      rasterSurface: { resolveSurface: () => recorder },
    });
    const frame = createFrame("frame");
    const image = createImage("image", {
      parentId: frame.id,
      pixelWidth: 101,
      pixelHeight: 101,
    });
    editor.nodes.insert([frame, image]);
    editor.selection.select(image.id);
    editor.raster.startCrop();
    editor.raster.updateCrop({ x: 50, y: 0, width: 50, height: 100 });
    editor.raster.commitCrop();
    editor.history.reset();

    for (const tool of ["brush", "eraser"] as const) {
      editor.tools.setActive(tool);
      editor.tools.setBrushSettings({ size: 8 }, tool);
      await editor.tools
        .dispatchCanvasPointerDown({ point: { x: 110, y: 125 } })
        ?.complete({ point: { x: 130, y: 175 } });
      expect(recorder.commits).toHaveLength(0);
      expect(editor.history.canUndo).toBe(false);
    }

    const cropped = editor.nodes.get(image.id);
    editor.tools.setActive("brush");
    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 170, y: 150 } })
      ?.complete({ point: { x: 120, y: 150 } });
    expect(recorder.commits).toHaveLength(1);
    expect(editor.nodes.get(image.id)).toEqual(cropped);

    editor.nodes.moveToParent(image.id, "root");
    expect(editor.raster.getWritableBounds(image.id)).toEqual({
      x: 0,
      y: 0,
      width: 50,
      height: 100,
    });
  });

  test("Crop replaces a detached Raster's retained writable canvas", () => {
    const editor = new Editor();
    const image = createImage("raster", {
      writableHeight: 400,
      writableWidth: 500,
      writableX: -100,
      writableY: -80,
    });

    editor.nodes.insert([image]);
    editor.selection.select(image.id);
    editor.raster.startCrop();
    editor.raster.updateCrop({ height: 70, width: 90, x: -20, y: -10 });
    editor.raster.commitCrop();

    expect(editor.nodes.get(image.id)).toMatchObject({
      height: 70,
      writableHeight: 70,
      writableWidth: 90,
      writableX: 0,
      writableY: 0,
      width: 90,
    });
  });

  test("Crop preview is transient, cancel is exact, and commit is one history step", () => {
    const editor = new Editor();
    const image = createImage("raster");

    editor.nodes.insert([image]);
    editor.history.reset();
    editor.selection.select(image.id);
    editor.raster.startCrop();
    editor.raster.updateCrop({ height: 150, width: 160, x: -30, y: -20 });

    expect(editor.raster.getCropPreviewNode()).toMatchObject({
      baseHeight: 100,
      baseWidth: 100,
      baseX: 30,
      baseY: 20,
      height: 150,
      width: 160,
    });
    expect(editor.nodes.get(image.id)).toEqual(image);
    expect(editor.raster.cancelCrop()).toBe(true);
    expect(editor.nodes.get(image.id)).toEqual(image);
    expect(editor.history.canUndo).toBe(false);

    editor.raster.startCrop();
    editor.raster.updateCrop({ height: 150, width: 160, x: -30, y: -20 });
    expect(editor.raster.commitCrop()).toBe(true);
    const committed = structuredClone(editor.nodes.get(image.id));

    expect(editor.history.canUndo).toBe(true);
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(image.id)).toEqual(image);
    expect(editor.history.canUndo).toBe(false);
    expect(editor.history.canRedo).toBe(true);
    expect(editor.history.redo()).toBe(true);
    expect(editor.nodes.get(image.id)).toEqual(committed);
  });

  test("Crop rejects a locked Raster", () => {
    const editor = new Editor();
    const image = createImage("raster", { locked: true });

    editor.nodes.insert([image]);
    editor.selection.select(image.id);

    expect(editor.raster.startCrop()).toBe(false);
    expect(editor.raster.cropSession).toBeNull();
  });

  test("document replacement clears transient Crop state", () => {
    const editor = new Editor();
    const image = createImage("raster");

    editor.nodes.insert([image]);
    editor.selection.select(image.id);
    expect(editor.raster.startCrop()).toBe(true);

    editor.getState().loadNodes([]);

    expect(editor.raster.cropSession).toBeNull();
    expect(editor.raster.getCropPreviewNode()).toBeNull();
  });

  test("Crop mode blocks destructive editor shortcuts", () => {
    const editor = new Editor();
    const image = createImage("raster");
    let prevented = false;

    editor.nodes.insert([image]);
    editor.selection.select(image.id);
    editor.raster.startCrop();

    expect(
      editor.tools.handleCanvasShortcutKeyDown(
        {
          altKey: false,
          code: "Delete",
          ctrlKey: false,
          metaKey: false,
          preventDefault: () => {
            prevented = true;
          },
          shiftKey: false,
        },
        "delete"
      )
    ).toBe(true);
    expect(prevented).toBe(true);
    expect(editor.nodes.get(image.id)).toEqual(image);
    expect(editor.raster.cropSession?.nodeId).toBe(image.id);
  });

  test("selection changes commit Crop before selecting another node", () => {
    const editor = new Editor();
    const image = createImage("raster");
    const other = createImage("other");

    editor.nodes.insert([image, other]);
    editor.selection.select(image.id);
    editor.raster.startCrop();
    editor.raster.updateCrop({ height: 80, width: 70, x: 10, y: 15 });

    editor.selection.select(other.id);

    expect(editor.raster.cropSession).toBeNull();
    expect(editor.selection.id).toBe(other.id);
    expect(editor.nodes.get(image.id)).toMatchObject({
      height: 80,
      width: 70,
    });
  });

  test("tool changes commit Crop before activating the next tool", () => {
    const editor = new Editor();
    const image = createImage("raster");

    editor.nodes.insert([image]);
    editor.selection.select(image.id);
    editor.raster.startCrop();
    editor.raster.updateCrop({ height: 80, width: 70, x: 10, y: 15 });

    editor.tools.setActive("brush");

    expect(editor.raster.cropSession).toBeNull();
    expect(editor.tools.active).toBe("brush");
    expect(editor.nodes.get(image.id)).toMatchObject({
      height: 80,
      width: 70,
    });
  });

  test("invalid Crop targets clear the transient session", () => {
    const editor = new Editor();
    const image = createImage("raster");

    editor.nodes.insert([image]);
    editor.selection.select(image.id);
    editor.raster.startCrop();
    editor.nodes.delete(image.id);

    expect(editor.raster.commitCrop()).toBe(false);
    expect(editor.raster.cropSession).toBeNull();
  });

  test("SVG export clips retained Crop pixels to visible Raster bounds", async () => {
    const editor = new Editor();
    const image = createImage("raster", {
      baseHeight: 100,
      baseWidth: 100,
      baseX: -20,
      baseY: -10,
      height: 60,
      width: 70,
    });

    editor.nodes.insert([image]);

    const svg = await editor.document.export();

    expect(svg).toContain(
      '<svg x="0" y="0" width="70" height="60" overflow="hidden">'
    );
    expect(svg).toContain(
      '<image href="data:image/png;base64,existing" x="-20" y="-10" width="100" height="100"'
    );
  });
});
