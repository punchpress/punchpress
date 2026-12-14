import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  createDefaultNode,
  createDefaultShapeNode,
  Editor,
  type OpenedFolderContents,
} from "@punchpress/engine";
import {
  decodeDataUrl,
  detectStandaloneFontExtension,
  PUNCH_WORKSPACE_SCHEMA,
  sha256Hex,
} from "@punchpress/punch-schema";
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

const CUSTOM_FONT_BYTES = buildStandaloneOtf("StudioDisplay");

const bundleToOpenedFolder = (
  bundle: Awaited<ReturnType<Editor["buildFolderWorkspaceAsync"]>>,
  folderName = "my-project"
): OpenedFolderContents => ({
  assets: Object.fromEntries(bundle.assets),
  commentsJson: bundle.commentsJson,
  folderName,
  fonts: [...bundle.fonts.entries()].map(([relativePath, bytes]) => ({
    bytes,
    fileName: relativePath.replace(FONTS_PREFIX_RE, ""),
    relativePath,
  })),
  manifestJson: bundle.manifestJson,
  rootVisualFiles: [],
  svgFilesByName: {
    ...Object.fromEntries(bundle.frameSvgs),
    ...(bundle.pasteboardSvg ? { "pasteboard.svg": bundle.pasteboardSvg } : {}),
  },
});

describe("Plain-folder workspace format & project-local fonts", () => {
  test("round-trips multi-frame workspace, pasteboard.svg, SHA-256 deduplicated assets/, and ./fonts/ local fonts", async () => {
    const editor = new Editor();
    const [projectFont] = editor.nodes.fonts.setProject([
      {
        bytes: CUSTOM_FONT_BYTES,
        fileName: "StudioDisplay.otf",
        relativePath: "fonts/StudioDisplay.otf",
      },
    ]);

    const frontFrame = {
      ...createDefaultArtboardNode("Front Print"),
      background: "#ffffff",
      height: 1200,
      id: "frame-front",
      locked: false,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      width: 1000,
    };
    const backFrame = {
      ...createDefaultArtboardNode("Back Print"),
      background: null,
      height: 1400,
      id: "frame-back",
      locked: true,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 1400, y: 100 },
      width: 1100,
    };
    const heroText = {
      ...createDefaultNode(projectFont.descriptor),
      fontSize: 120,
      id: "front-title",
      parentId: frontFrame.id,
      text: "PUNCH",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 500, y: 400 },
      warp: { bend: 0.45, kind: "arch" as const },
    };
    // Two image nodes sharing identical PNG bytes -> must deduplicate to ONE file!
    const imgA = {
      ...createDefaultImageNode({
        height: 200,
        name: "Graphic A",
        src: PNG_1X1,
        width: 200,
      }),
      assetId: "asset:img-a",
      id: "img-a",
      parentId: frontFrame.id,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 100, y: 600 },
    };
    const imgB = {
      ...createDefaultImageNode({
        height: 200,
        name: "Graphic B",
        src: PNG_1X1,
        width: 200,
      }),
      assetId: "asset:img-b",
      id: "img-b",
      parentId: backFrame.id,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 1600, y: 300 },
    };
    // Loose root-level object outside any frame -> must emit pasteboard.svg!
    const looseStar = {
      ...createDefaultShapeNode("star"),
      id: "loose-star",
      parentId: "root",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: -400, y: 200 },
    };

    editor
      .getState()
      .loadNodes([
        frontFrame,
        heroText,
        imgA,
        backFrame,
        imgB,
        looseStar,
      ] as any);

    const bundle = await editor.document.buildFolderWorkspaceAsync();
    const expectedAssetHash = await sha256Hex(decodeDataUrl(PNG_1X1).bytes);
    const expectedFontHash = await sha256Hex(CUSTOM_FONT_BYTES);

    // Manifest schema & structure
    expect(bundle.manifest.schema).toBe(PUNCH_WORKSPACE_SCHEMA);
    expect(bundle.manifest.frames).toEqual([
      {
        background: "#ffffff",
        file: "front-print.svg",
        height: 1200,
        id: "frame-front",
        locked: false,
        name: "Front Print",
        width: 1000,
        x: 0,
        y: 0,
      },
      {
        background: null,
        file: "back-print.svg",
        height: 1400,
        id: "frame-back",
        locked: true,
        name: "Back Print",
        width: 1100,
        x: 1400,
        y: 100,
      },
    ]);
    expect(bundle.manifest.pasteboard).toBe("pasteboard.svg");
    expect(bundle.pasteboardSvg).not.toBeNull();

    // Content-addressed deduplication: 2 image nodes with same PNG -> 1 file!
    expect([...bundle.assets.keys()]).toEqual([
      `assets/${expectedAssetHash}.png`,
    ]);
    expect(bundle.frameSvgs.get("front-print.svg")).toContain(
      `href="assets/${expectedAssetHash}.png"`
    );
    expect(bundle.frameSvgs.get("back-print.svg")).toContain(
      `href="assets/${expectedAssetHash}.png"`
    );
    expect(bundle.frameSvgs.get("front-print.svg")).not.toContain(
      "data:image/png;base64,"
    );

    // Project-local font copied once to fonts/<sha256>.otf & referenced on text node!
    expect([...bundle.fonts.keys()]).toEqual([`fonts/${expectedFontHash}.otf`]);
    expect(bundle.frameSvgs.get("front-print.svg")).toContain(
      `punch:font-file="fonts/${expectedFontHash}.otf"`
    );

    // Reopen into a completely fresh Editor with NO system fonts installed!
    const reopened = new Editor();
    reopened.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [],
      state: "ready",
    });

    const loadResult = await reopened.document.loadFolderWorkspace(
      bundleToOpenedFolder(bundle)
    );

    expect(loadResult.empty).toBe(false);
    if (loadResult.empty) {
      return;
    }

    expect(loadResult.tier).toBe(1);
    // Project-local font from ./fonts/ was registered before fallback -> zero missing fonts!
    expect(loadResult.missingFonts).toEqual([]);
    expect(reopened.nodes.get("frame-front")).toMatchObject({
      name: "Front Print",
      transform: { x: 0, y: 0 },
    });
    expect(reopened.nodes.get("frame-back")).toMatchObject({
      background: null,
      locked: true,
      name: "Back Print",
      transform: { x: 1400, y: 100 },
    });
    expect(reopened.nodes.get("front-title")).toMatchObject({
      parentId: "frame-front",
      text: "PUNCH",
      warp: { bend: 0.45, kind: "arch" },
    });
    expect(reopened.nodes.get("img-b")).toMatchObject({
      parentId: "frame-back",
      src: PNG_1X1,
      transform: { x: 1600, y: 300 },
    });
    expect(reopened.nodes.get("loose-star")).toMatchObject({
      parentId: "root",
      shape: "star",
      transform: { x: -400, y: 200 },
    });
  });

  test("omits pasteboard.svg when there are no loose root-level objects and skips .ttc font collections", async () => {
    const ttcBytes = new Uint8Array([
      0x74, 0x74, 0x63, 0x66, 0x00, 0x01, 0x00, 0x00,
    ]);
    expect(detectStandaloneFontExtension(ttcBytes)).toBeNull();
    expect(detectStandaloneFontExtension(CUSTOM_FONT_BYTES)).toBe("otf");

    const editor = new Editor();
    editor.nodes.fonts.setBytesLoader(async () => ttcBytes.buffer);
    const frame = createDefaultArtboardNode("Only Frame");
    const text = {
      ...createDefaultNode({
        family: "System TTC",
        fullName: "System TTC Regular",
        postscriptName: "SystemTTC-Regular",
        style: "Regular",
      }),
      id: "ttc-text",
      parentId: frame.id,
      text: "HELLO",
    };
    editor.getState().loadNodes([frame, text] as any);

    const bundle = await editor.document.buildFolderWorkspaceAsync();
    expect(bundle.manifest.pasteboard).toBeUndefined();
    expect(bundle.pasteboardSvg).toBeNull();
    // Giant macOS .ttc collections are NEVER copied into fonts/.
    expect(bundle.fonts.size).toBe(0);
    expect(bundle.frameSvgs.get("only-frame.svg")).not.toContain(
      "punch:font-file="
    );
  });

  test("Three-tier Open Folder: Tier 2 arranges raw .svg/.png/.jpg side-by-side without manifest", async () => {
    const editor = new Editor();
    const rawSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect x="20" y="20" width="100" height="80" fill="#10b981"/></svg>';
    const pngBytes = decodeDataUrl(PNG_2X2).bytes;

    const result = await editor.document.loadFolderWorkspace({
      assets: {},
      folderName: "raw-artwork",
      fonts: [],
      manifestJson: null,
      rootVisualFiles: [
        { kind: "svg", name: "alpha.svg", text: rawSvg },
        {
          bytes: pngBytes,
          kind: "image",
          mimeType: "image/png",
          name: "beta.png",
        },
      ],
      svgFilesByName: { "alpha.svg": rawSvg },
    });

    expect(result.empty).toBe(false);
    if (result.empty) {
      return;
    }

    expect(result.tier).toBe(2);
    expect(result.importedFileCount).toBe(2);

    const artboards = editor.nodes.all.filter(
      (node) => node.type === "artboard"
    );
    expect(artboards).toHaveLength(2);
    expect(artboards[0]).toMatchObject({
      height: 300,
      name: "alpha",
      transform: { x: 0, y: 0 },
      width: 400,
    });
    // Placed cleanly side-by-side (400 + 120 gap = 520)
    expect(artboards[1]).toMatchObject({
      height: 2,
      name: "beta",
      transform: { x: 520, y: 0 },
      width: 2,
    });
  });

  test("Three-tier Open Folder: Tier 3 returns empty non-destructively for folders with no visual files", async () => {
    const editor = new Editor();
    const result = await editor.document.loadFolderWorkspace({
      assets: {},
      folderName: "empty-folder",
      fonts: [],
      manifestJson: null,
      rootVisualFiles: [],
      svgFilesByName: {},
    });

    expect(result).toEqual({
      empty: true,
      folderName: "empty-folder",
      tier: 3,
    });
    expect(editor.nodes.all).toEqual([]);
  });
});
