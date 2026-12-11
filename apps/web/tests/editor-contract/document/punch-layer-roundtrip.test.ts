import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  DEFAULT_LOCAL_FONT,
  LEGACY_DOCUMENT_VERSION,
  parseDesignDocument,
} from "@punchpress/punch-schema";

const PNG_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";
const CURRENT_RASTER_SRC = "data:image/png,current-raster-state";
const UNDONE_RASTER_SRC = "data:image/png,undone-raster-state";
const SHA256_PNG_ASSET_RE = /^assets\/[0-9a-f]{64}\.png$/;
const textDecoder = new TextDecoder();

const transform = (x: number, y: number, rotation = 0) => ({
  rotation,
  scaleX: 1,
  scaleY: 1,
  x,
  y,
});

const rectangleContour = (width: number, height: number) => ({
  closed: true,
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
      point: { x: width, y: 0 },
      pointType: "corner" as const,
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: width, y: height },
      pointType: "corner" as const,
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 0, y: height },
      pointType: "corner" as const,
    },
  ],
});

const createPathNode = (id: string, parentId: string, fill: string) => ({
  appearance: createSolidAppearance({
    fill,
    join: "bevel",
    miterLimit: 8,
    stroke: "#111111",
    strokeWidth: 3,
  }),
  contours: [rectangleContour(90, 60)],
  fillRule: "evenodd" as const,
  id,
  opacity: 0.8,
  parentId,
  transform: transform(20, 30, 8),
  type: "path" as const,
  visible: true,
});

const createLayerRoundTripNodes = () => [
  {
    background: "#f8f8f8",
    height: 900,
    id: "artboard-layer",
    locked: false,
    name: "Artboard Layer",
    opacity: 1,
    parentId: "root",
    transform: transform(100, 120),
    type: "artboard" as const,
    visible: true,
    width: 1200,
  },
  {
    id: "empty-layer",
    name: "Empty Layer",
    opacity: 1,
    parentId: "root",
    type: "empty" as const,
    visible: true,
  },
  {
    id: "group-layer",
    name: "Group Layer",
    opacity: 0.92,
    parentId: "root",
    transform: transform(40, 55, -6),
    type: "group" as const,
    visible: true,
  },
  {
    appearance: createSolidAppearance({
      fill: "#202020",
      stroke: "#ffffff",
      strokeWidth: 2,
    }),
    font: DEFAULT_LOCAL_FONT,
    fontSize: 72,
    id: "text-layer",
    opacity: 1,
    parentId: "group-layer",
    text: "Punch",
    tracking: 14,
    transform: transform(12, 18, 4),
    type: "text" as const,
    visible: true,
    warp: {
      amplitude: 8,
      cycles: 2,
      kind: "wave" as const,
    },
  },
  {
    cornerRadii: [4, 8, 12, 16],
    appearance: createSolidAppearance({
      fill: "#ffcc00",
      stroke: "#222222",
      strokeWidth: 6,
    }),
    height: 180,
    id: "shape-layer",
    opacity: 0.75,
    parentId: "artboard-layer",
    points: [
      { x: -90, y: -60 },
      { x: 90, y: -60 },
      { x: 90, y: 60 },
      { x: -90, y: 60 },
    ],
    shape: "polygon" as const,
    transform: transform(320, 260, 15),
    type: "shape" as const,
    visible: false,
    width: 240,
  },
  {
    assetId: "asset_image_layer",
    height: 64,
    id: "image-layer",
    mimeType: "image/png" as const,
    name: "Image Layer",
    opacity: 0.65,
    parentId: "root",
    src: PNG_SRC,
    transform: transform(500, 360, 22),
    type: "image" as const,
    visible: true,
    width: 128,
  },
  {
    id: "vector-layer",
    name: "Vector Layer",
    opacity: 0.87,
    parentId: "root",
    pathComposition: "compound-fill" as const,
    transform: transform(720, 180, 11),
    type: "vector" as const,
    visible: true,
  },
  createPathNode("vector-child-path", "vector-layer", "#00aaff"),
  createPathNode("standalone-path-layer", "root", "#aa00ff"),
];

const getLayerSignature = (
  nodes: ReturnType<typeof createLayerRoundTripNodes>
) =>
  nodes.map((node) => ({
    id: node.id,
    parentId: node.parentId,
    type: node.type,
    visible: node.visible,
  }));

const createHistoryRasterNode = (src: string) => ({
  assetId: "asset_history_image",
  height: 24,
  id: "history-image-layer",
  mimeType: "image/png" as const,
  name: "History Image Layer",
  opacity: 1,
  parentId: "root",
  src,
  transform: transform(40, 60),
  type: "image" as const,
  visible: true,
  width: 32,
});

const getFolderRasterState = async (editor: Editor) => {
  const bundle = await editor.buildFolderWorkspaceAsync();
  const rasterEntries = [...bundle.assets.keys()];
  const firstEntry = rasterEntries[0];

  if (!firstEntry) {
    throw new Error("Expected content-addressed raster asset");
  }

  const rasterBytes = bundle.assets.get(firstEntry) as Uint8Array;
  const svgContent =
    bundle.pasteboardSvg ?? [...bundle.frameSvgs.values()][0] ?? "";

  return {
    rasterEntries,
    rasterPayload: textDecoder.decode(rasterBytes),
    svgContent,
  };
};

describe("SVG and folder layer persistence", () => {
  test("round-trips every layer source kind through editable SVG save and load", async () => {
    const editor = new Editor();
    editor.getState().loadNodes(createLayerRoundTripNodes());

    const beforeNodes = [...editor.nodes];
    const svg = await editor.saveDocumentSvgAsync();
    const reloadedEditor = new Editor();

    await reloadedEditor.loadSvgDocument(svg);

    expect(getLayerSignature(reloadedEditor.nodes)).toEqual(
      getLayerSignature(beforeNodes)
    );
  });

  test("stores image bytes once as content-addressed folder assets without inline data URLs", async () => {
    const editor = new Editor();
    editor.getState().loadNodes(createLayerRoundTripNodes());

    const bundle = await editor.buildFolderWorkspaceAsync();
    const allSvgs = [
      ...bundle.frameSvgs.values(),
      ...(bundle.pasteboardSvg ? [bundle.pasteboardSvg] : []),
    ].join("\n");

    expect(bundle.assets.size).toBe(1);
    const [assetPath] = [...bundle.assets.keys()];
    expect(assetPath).toMatch(SHA256_PNG_ASSET_RE);
    expect(allSvgs).toContain(`href="${assetPath}"`);
    expect(allSvgs).not.toContain("data:image/png;base64,");
  });

  test("stores encoded Raster sample dimensions independently from resized geometry", async () => {
    const editor = new Editor();
    const image = createLayerRoundTripNodes().find(
      (node) => node.id === "image-layer"
    );

    if (image?.type !== "image") {
      throw new Error("Expected image layer");
    }

    editor.getState().loadNodes([
      {
        ...image,
        baseHeight: 120,
        baseWidth: 160,
        height: 120,
        pixelHeight: 1,
        pixelWidth: 1,
        src: PNG_SRC,
        width: 160,
      },
    ]);
    const svg = await editor.saveDocumentSvgAsync();
    const reloaded = new Editor();
    await reloaded.loadSvgDocument(svg);
    const restored = reloaded.getNode("image-layer");

    expect(restored).toMatchObject({
      baseHeight: 120,
      baseWidth: 160,
      height: 120,
      pixelHeight: 1,
      pixelWidth: 1,
      width: 160,
    });
  });

  test("rejects unsupported tiled prototype Raster assets", () => {
    const tiledPrototype = {
      assets: {
        asset_tiled_prototype: {
          colorSpace: "srgb",
          currentMimeType: "image/png",
          hasAlpha: true,
          height: 64,
          id: "asset_tiled_prototype",
          kind: "raster",
          name: "Tiled prototype",
          originalMimeType: "image/png",
          preferredExportMimeType: "image/png",
          storage: "tiled",
          tileSize: 32,
          tiles: [
            {
              col: 0,
              height: 32,
              ref: "assets/raster/tile.png",
              row: 0,
              width: 32,
              x: 0,
              y: 0,
            },
          ],
          width: 64,
        },
      },
      nodes: [
        {
          assetId: "asset_tiled_prototype",
          height: 64,
          id: "tiled-prototype",
          name: "Tiled prototype",
          opacity: 1,
          parentId: "root",
          transform: transform(0, 0),
          type: "image",
          visible: true,
          width: 64,
        },
      ],
      version: LEGACY_DOCUMENT_VERSION,
    };

    expect(() => parseDesignDocument(JSON.stringify(tiledPrototype))).toThrow();
  });

  test("writes only the current raster payload after undo and redo", async () => {
    const editor = new Editor();

    editor.getState().loadNodes([createHistoryRasterNode(CURRENT_RASTER_SRC)]);
    editor.run(() => {
      editor.getState().updateNodeById("history-image-layer", (node) => {
        if (node.type !== "image") {
          return node;
        }

        return {
          ...node,
          src: UNDONE_RASTER_SRC,
        };
      });
    });

    expect(editor.undo()).toBe(true);

    const undoState = await getFolderRasterState(editor);
    expect(undoState.rasterEntries).toHaveLength(1);
    expect(undoState.rasterPayload).toBe("current-raster-state");
    expect(undoState.svgContent).toContain(undoState.rasterEntries[0]);

    expect(editor.redo()).toBe(true);

    const redoState = await getFolderRasterState(editor);
    expect(redoState.rasterEntries).toHaveLength(1);
    expect(redoState.rasterPayload).toBe("undone-raster-state");
    expect(redoState.svgContent).toContain(redoState.rasterEntries[0]);
  });
});
