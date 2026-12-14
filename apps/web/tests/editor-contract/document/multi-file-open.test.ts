import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  createDefaultNode,
  createDefaultShapeNode,
  Editor,
  MULTI_FILE_FRAME_GAP,
} from "@punchpress/engine";
import { decodeDataUrl, sha256Hex } from "@punchpress/punch-schema";
import opentype from "opentype.js";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";
const PNG_2X2 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNgYGD4z8DAwMAAAA0AAf8K0qoAAAAASUVORK5CYII=";
const FONTS_PREFIX_RE = /^fonts\//;

const buildStandaloneOtf = (familyName: string) => {
  const path = new opentype.Path();
  path.moveTo(0, 0);
  path.lineTo(500, 0);
  path.lineTo(500, 700);
  path.lineTo(0, 700);
  path.close();

  const glyphs = [
    new opentype.Glyph({
      advanceWidth: 500,
      name: ".notdef",
      path,
      unicode: 0,
    }),
    ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(
      (char) =>
        new opentype.Glyph({
          advanceWidth: 550,
          name: char,
          path,
          unicode: char.charCodeAt(0),
        })
    ),
  ];

  const font = new opentype.Font({
    ascender: 800,
    descender: -200,
    familyName,
    glyphs,
    styleName: "Regular",
    unitsPerEm: 1000,
  });

  return new Uint8Array(font.toArrayBuffer());
};

const DISPLAY_FONT_BYTES = buildStandaloneOtf("PosterDisplay");
const SECONDARY_FONT_BYTES = buildStandaloneOtf("BadgeSans");

describe("Multi-file open onto one canvas", () => {
  test("places multiple PunchPress SVGs with warped text, sibling assets/fonts, plain SVG, and PNG side-by-side as Frames", async () => {
    // Author PunchPress SVG #1 (arch-warped text with project font + raster asset)
    const authorA = new Editor();
    const [fontA] = authorA.nodes.fonts.setProject([
      {
        bytes: DISPLAY_FONT_BYTES,
        fileName: "PosterDisplay.otf",
        relativePath: "fonts/PosterDisplay.otf",
      },
    ]);
    const frameA = {
      ...createDefaultArtboardNode("Poster Front"),
      background: "#111111",
      height: 1200,
      id: "shared-frame-id",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 50, y: 75 },
      width: 1000,
    };
    const textA = {
      ...createDefaultNode(fontA.descriptor),
      fontSize: 120,
      id: "shared-text-id",
      parentId: frameA.id,
      text: "ARCHED",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 500, y: 300 },
      warp: { bend: 0.4, kind: "arch" as const },
    };
    const imgA = {
      ...createDefaultImageNode({
        height: 200,
        name: "Badge",
        src: PNG_1X1,
        width: 200,
      }),
      assetId: "asset:a",
      id: "img-a",
      parentId: frameA.id,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 200, y: 600 },
    };
    authorA.getState().loadNodes([frameA, textA, imgA] as any);
    const bundleA = await authorA.document.buildFolderWorkspaceAsync();
    const svgA = bundleA.frameSvgs.get("poster-front.svg") ?? "";

    // Author PunchPress SVG #2 (wave-warped text + same IDs to verify collision-free remapping)
    const authorB = new Editor();
    const [fontB] = authorB.nodes.fonts.setProject([
      {
        bytes: SECONDARY_FONT_BYTES,
        fileName: "BadgeSans.otf",
        relativePath: "fonts/BadgeSans.otf",
      },
    ]);
    const frameB = {
      ...createDefaultArtboardNode("Poster Back"),
      background: null,
      height: 900,
      id: "shared-frame-id",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      width: 800,
    };
    const textB = {
      ...createDefaultNode(fontB.descriptor),
      fontSize: 96,
      id: "shared-text-id",
      parentId: frameB.id,
      text: "WAVED",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 400, y: 400 },
      warp: { amplitude: 32, cycles: 2, kind: "wave" as const },
    };
    authorB.getState().loadNodes([frameB, textB] as any);
    const bundleB = await authorB.document.buildFolderWorkspaceAsync();
    const svgB = bundleB.frameSvgs.get("poster-back.svg") ?? "";

    // Plain SVG (non-PunchPress)
    const plainSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect x="40" y="40" width="200" height="120" fill="#2563eb"/></svg>';
    const pngBytes = decodeDataUrl(PNG_2X2).bytes;

    // Open all 4 files onto ONE fresh Editor with no system fonts installed
    const canvasEditor = new Editor();
    canvasEditor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [],
      state: "ready",
    });

    const resolution = await canvasEditor.document.loadMultiFileCanvas({
      files: [
        {
          assets: Object.fromEntries(bundleA.assets),
          fonts: [...bundleA.fonts.entries()].map(([relativePath, bytes]) => ({
            bytes,
            fileName: relativePath.replace(FONTS_PREFIX_RE, ""),
            relativePath,
          })),
          kind: "svg",
          name: "poster-front.svg",
          text: svgA,
        },
        {
          assets: Object.fromEntries(bundleB.assets),
          fonts: [...bundleB.fonts.entries()].map(([relativePath, bytes]) => ({
            bytes,
            fileName: relativePath.replace(FONTS_PREFIX_RE, ""),
            relativePath,
          })),
          kind: "svg",
          name: "poster-back.svg",
          text: svgB,
        },
        {
          kind: "svg",
          name: "plain-badge.svg",
          text: plainSvg,
        },
        {
          bytes: pngBytes,
          kind: "image",
          mimeType: "image/png",
          name: "photo.png",
        },
      ],
    });

    expect(resolution.importedFileCount).toBe(4);
    expect(resolution.missingFonts).toEqual([]);

    const artboards = canvasEditor.nodes.all.filter(
      (node) => node.type === "artboard"
    );
    expect(artboards).toHaveLength(4);

    // Side-by-side horizontal layout with exact gutter spacing
    expect(artboards[0]).toMatchObject({
      background: "#111111",
      height: 1200,
      name: "Poster Front",
      transform: { x: 0, y: 0 },
      width: 1000,
    });
    expect(artboards[1]).toMatchObject({
      background: null,
      height: 900,
      name: "Poster Back",
      transform: { x: 1000 + MULTI_FILE_FRAME_GAP, y: 0 },
      width: 800,
    });
    expect(artboards[2]).toMatchObject({
      height: 400,
      name: "plain-badge",
      transform: {
        x: 1000 + MULTI_FILE_FRAME_GAP + 800 + MULTI_FILE_FRAME_GAP,
        y: 0,
      },
      width: 600,
    });
    expect(artboards[3]).toMatchObject({
      background: null,
      height: 2,
      name: "photo",
      transform: {
        x:
          1000 +
          MULTI_FILE_FRAME_GAP +
          800 +
          MULTI_FILE_FRAME_GAP +
          600 +
          MULTI_FILE_FRAME_GAP,
        y: 0,
      },
      width: 2,
    });

    // Live warped text preserved & remapped to distinct parent frames
    const textNodes = canvasEditor.nodes.all.filter(
      (node) => node.type === "text"
    );
    expect(textNodes).toHaveLength(2);
    expect(textNodes[0]).toMatchObject({
      parentId: artboards[0].id,
      text: "ARCHED",
      warp: { bend: 0.4, kind: "arch" },
    });
    expect(textNodes[1]).toMatchObject({
      parentId: artboards[1].id,
      text: "WAVED",
      warp: { amplitude: 32, cycles: 2, kind: "wave" },
    });
    expect(textNodes[0].id).not.toBe(textNodes[1].id);

    // Sibling raster asset hydrated inside Frame 1, and PNG hydrated inside Frame 4
    const imageNodes = canvasEditor.nodes.all.filter(
      (node) => node.type === "image"
    );
    expect(imageNodes).toHaveLength(2);
    expect(imageNodes[0]).toMatchObject({
      parentId: artboards[0].id,
      src: PNG_1X1,
    });
    expect(imageNodes[1]).toMatchObject({
      parentId: artboards[3].id,
      pixelHeight: 2,
      pixelWidth: 2,
      src: PNG_2X2,
    });

    // Plain SVG vector child attached to Frame 3
    const frame3Children = canvasEditor.nodes.all.filter(
      (node) => node.parentId === artboards[2].id
    );
    expect(frame3Children.length).toBeGreaterThan(0);
  });
});

describe("Frame-scoped Export Target bundle builder", () => {
  test("exports only selected frames with deduplicated assets/ and fonts/ and unique slugs", async () => {
    const editor = new Editor();
    const [fontA, fontB] = editor.nodes.fonts.setProject([
      {
        bytes: DISPLAY_FONT_BYTES,
        fileName: "PosterDisplay.otf",
        relativePath: "fonts/PosterDisplay.otf",
      },
      {
        bytes: SECONDARY_FONT_BYTES,
        fileName: "BadgeSans.otf",
        relativePath: "fonts/BadgeSans.otf",
      },
    ]);

    const frame1 = {
      ...createDefaultArtboardNode("Hero Print"),
      background: "#ffffff",
      height: 800,
      id: "frame-1",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      width: 600,
    };
    const frame2 = {
      ...createDefaultArtboardNode("Hero Print"),
      background: null,
      height: 800,
      id: "frame-2",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 720, y: 0 },
      width: 600,
    };
    const unselectedFrame = {
      ...createDefaultArtboardNode("Ignored Frame"),
      background: "#ffffff",
      height: 400,
      id: "frame-3",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 1500, y: 0 },
      width: 400,
    };

    const text1 = {
      ...createDefaultNode(fontA.descriptor),
      id: "text-1",
      parentId: frame1.id,
      text: "ONE",
    };
    const textIgnored = {
      ...createDefaultNode(fontB.descriptor),
      id: "text-ignored",
      parentId: unselectedFrame.id,
      text: "UNUSED",
    };
    const img1 = {
      ...createDefaultImageNode({
        height: 100,
        name: "Logo 1",
        src: PNG_1X1,
        width: 100,
      }),
      assetId: "asset:1",
      id: "img-1",
      parentId: frame1.id,
    };
    const img2 = {
      ...createDefaultImageNode({
        height: 100,
        name: "Logo 2",
        src: PNG_1X1,
        width: 100,
      }),
      assetId: "asset:2",
      id: "img-2",
      parentId: frame2.id,
    };
    const imgIgnored = {
      ...createDefaultImageNode({
        height: 100,
        name: "Unused Image",
        src: PNG_2X2,
        width: 100,
      }),
      assetId: "asset:ignored",
      id: "img-ignored",
      parentId: unselectedFrame.id,
    };
    const star = {
      ...createDefaultShapeNode("star"),
      id: "star-1",
      parentId: frame2.id,
    };

    editor
      .getState()
      .loadNodes([
        frame1,
        text1,
        img1,
        frame2,
        img2,
        star,
        unselectedFrame,
        textIgnored,
        imgIgnored,
      ] as any);

    const bundle = await editor.document.buildFrameExportBundleAsync([
      frame1.id,
      frame2.id,
    ]);
    const expectedAssetHash = await sha256Hex(decodeDataUrl(PNG_1X1).bytes);
    const expectedFontHash = await sha256Hex(DISPLAY_FONT_BYTES);

    expect(bundle.frames.map((frame) => frame.slug)).toEqual([
      "hero-print",
      "hero-print-2",
    ]);
    expect(bundle.frames.map((frame) => frame.svgFileName)).toEqual([
      "hero-print.svg",
      "hero-print-2.svg",
    ]);
    expect(bundle.frames.map((frame) => frame.pngFileName)).toEqual([
      "hero-print.png",
      "hero-print-2.png",
    ]);

    // Only assets and fonts from the 2 selected frames are included (not PNG_2X2 or fontB!)
    expect([...bundle.assets.keys()]).toEqual([
      `assets/${expectedAssetHash}.png`,
    ]);
    expect([...bundle.fonts.keys()]).toEqual([`fonts/${expectedFontHash}.otf`]);
    expect(bundle.frames[0].svg).toContain(
      `href="assets/${expectedAssetHash}.png"`
    );
    expect(bundle.frames[0].svg).toContain(
      `punch:font-file="fonts/${expectedFontHash}.otf"`
    );
    expect(bundle.frames[1].svg).toContain(
      `href="assets/${expectedAssetHash}.png"`
    );
  });
});
