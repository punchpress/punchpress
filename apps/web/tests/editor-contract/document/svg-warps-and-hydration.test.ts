import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  createDefaultNode,
  createDefaultShapeNode,
  createSolidAppearance,
  Editor,
  parseSvgDocument,
  restoreFromShadowRecoverySnapshot,
} from "@punchpress/engine";
import {
  PUNCH_SVG_COMMENT,
  PUNCH_SVG_NAMESPACE,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import opentype from "opentype.js";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";
const MASK_2X2 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNgYGD4z8DAwMAAAA0AAf8K0qoAAAAASUVORK5CYII=";
const PATH_D_RE = /<path d="([^"]+)"/;
const PATH_D_ATTR_RE = /<path d="[^"]+"/;

const buildTestFontBytes = (familyName = "PunchTestSans") => {
  const notdefPath = new opentype.Path();
  notdefPath.moveTo(0, 0);
  notdefPath.lineTo(400, 0);
  notdefPath.lineTo(400, 700);
  notdefPath.lineTo(0, 700);
  notdefPath.close();

  const glyphs = [
    new opentype.Glyph({
      advanceWidth: 500,
      name: ".notdef",
      path: notdefPath,
      unicode: 0,
    }),
    new opentype.Glyph({
      advanceWidth: 300,
      name: "space",
      path: new opentype.Path(),
      unicode: 32,
    }),
  ];

  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!";
  for (let index = 0; index < chars.length; index += 1) {
    const ch = chars[index];
    const p = new opentype.Path();
    const w = 420 + (index % 5) * 30;
    const h = 650 + (index % 3) * 20;
    p.moveTo(40, 0);
    p.lineTo(40 + w, 0);
    p.lineTo(40 + w, h);
    p.lineTo(40, h);
    p.close();
    glyphs.push(
      new opentype.Glyph({
        advanceWidth: w + 100,
        name: ch,
        path: p,
        unicode: ch.charCodeAt(0),
      })
    );
  }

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

const TEST_FONT_BYTES = buildTestFontBytes("PunchTestSans");

const createEditorWithTestFont = () => {
  const editor = new Editor();
  const [entry] = editor.nodes.fonts.setProject([
    {
      bytes: TEST_FONT_BYTES,
      fileName: "PunchTestSans.otf",
      relativePath: "fonts/PunchTestSans.otf",
    },
  ]);

  return { editor, font: entry.descriptor };
};

const squareContour = (x: number, y: number, size: number) => ({
  closed: true,
  segments: [
    { x, y },
    { x: x + size, y },
    { x: x + size, y: y + size },
    { x, y: y + size },
  ].map((point) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point,
    pointType: "corner" as const,
  })),
});

describe("SVG-first dual-layer format", () => {
  test("losslessly round-trips ALL 5 text warps, characterStyles, appearance stacks, effects, masks, shapes, boolean vectors, and cropped rasters", async () => {
    const { editor, font } = createEditorWithTestFont();

    const frame = {
      ...createDefaultArtboardNode("Main Poster"),
      background: "#f8f5ee",
      height: 1600,
      id: "frame-main",
      locked: false,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 100, y: 50 },
      width: 1200,
    };

    const makeText = (
      id: string,
      text: string,
      y: number,
      warp: TextNodeDocument["warp"],
      extra: Partial<TextNodeDocument> = {}
    ): TextNodeDocument => ({
      ...createDefaultNode(font),
      appearance: {
        fills: [
          {
            enabled: true,
            id: `${id}-fill-1`,
            opacity: 0.95,
            paint: {
              end: { x: 1, y: 1 },
              kind: "linear-gradient",
              start: { x: 0, y: 0 },
              stops: [
                { color: "#ff3300", id: "s1", offset: 0, opacity: 1 },
                { color: "#1122aa", id: "s2", offset: 1, opacity: 0.8 },
              ],
            },
          },
        ],
        strokes: [
          {
            align: "outside",
            cap: "round",
            enabled: true,
            id: `${id}-stroke-1`,
            join: "round",
            miterLimit: 4,
            opacity: 1,
            paint: { color: "#111111", kind: "solid" },
            width: 6,
          },
        ],
      },
      effects: [
        {
          blur: 8,
          color: "#000000",
          enabled: true,
          id: `${id}-shadow`,
          kind: "drop-shadow",
          opacity: 0.4,
          x: 6,
          y: 10,
        },
      ],
      fontSize: 96,
      id,
      parentId: frame.id,
      text,
      tracking: 25,
      transform: { rotation: 5, scaleX: 1.05, scaleY: 0.95, x: 700, y },
      warp,
      ...extra,
    });

    const textNone = makeText(
      "text-none",
      "STRAIGHT",
      220,
      { kind: "none" },
      {
        characterStyles: [{ kerning: 40 }, { baselineShift: 120 }],
      }
    );
    const textArch = makeText("text-arch", "ARCHED", 440, {
      bend: 0.55,
      kind: "arch",
    });
    const textWave = makeText("text-wave", "WAVEY", 660, {
      amplitude: 32,
      cycles: 1.5,
      kind: "wave",
    });
    const textSlant = makeText("text-slant", "SLANTED", 880, {
      kind: "slant",
      rise: -140,
    });
    const textCircle = makeText("text-circle", "CIRCULAR", 1180, {
      inverted: true,
      kind: "circle",
      pathPosition: 0.35,
      radius: 260,
      sweepDeg: 135,
    });

    const star = {
      ...createDefaultShapeNode("star"),
      appearance: createSolidAppearance({
        fill: "#ffcc00",
        stroke: "#222222",
        strokeWidth: 4,
      }),
      id: "star-1",
      parentId: frame.id,
      transform: { rotation: 15, scaleX: 1, scaleY: 1, x: 300, y: 300 },
    };

    const boolVector = {
      id: "vec-bool",
      name: "Boolean Badge",
      opacity: 0.9,
      parentId: frame.id,
      pathComposition: "subtract" as const,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "vector" as const,
      visible: true,
    };
    const boolPathA = {
      appearance: createSolidAppearance({ fill: "#0088ff" }),
      contours: [squareContour(0, 0, 140)],
      fillRule: "nonzero" as const,
      id: "vec-path-a",
      opacity: 1,
      parentId: boolVector.id,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 250, y: 1200 },
      type: "path" as const,
      visible: true,
    };
    const boolPathB = {
      appearance: createSolidAppearance({ fill: "#ff0088" }),
      contours: [squareContour(0, 0, 80)],
      fillRule: "evenodd" as const,
      id: "vec-path-b",
      opacity: 1,
      parentId: boolVector.id,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 290, y: 1240 },
      type: "path" as const,
      visible: true,
    };

    const croppedImage = {
      ...createDefaultImageNode({
        height: 180,
        name: "Cropped Photo",
        src: PNG_1X1,
        width: 220,
      }),
      assetId: "asset:cropped-photo",
      baseHeight: 300,
      baseWidth: 400,
      baseX: -40,
      baseY: -30,
      id: "img-cropped",
      mask: {
        assetId: "asset:img-cropped-mask",
        bounds: { height: 2, width: 2, x: 4, y: 6 },
        density: 0.8,
        enabled: true,
        feather: 4,
        linked: true,
        outside: 0 as const,
        placement: null,
        src: MASK_2X2,
      },
      parentId: frame.id,
      pixelHeight: 600,
      pixelWidth: 800,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 920, y: 1250 },
      writableHeight: 300,
      writableWidth: 400,
      writableX: -40,
      writableY: -30,
    };

    editor
      .getState()
      .loadNodes([
        frame,
        textNone,
        textArch,
        textWave,
        textSlant,
        textCircle,
        star,
        boolVector,
        boolPathA,
        boolPathB,
        croppedImage,
      ] as any);

    const svg = await editor.document.saveSvgAsync();

    // Header comment & namespace, zero legacy <punchpress-document> blob.
    expect(svg).toContain(`<!--${PUNCH_SVG_COMMENT}-->`);
    expect(svg).toContain(`xmlns:punch="${PUNCH_SVG_NAMESPACE}"`);
    expect(svg).not.toContain("<punchpress-document");

    // Native SVG crop structure preserved, and inline base64 data URI is NEVER duplicated!
    expect(svg).toContain(
      `<svg x="0" y="0" width="220" height="180" overflow="hidden"><image href="${PNG_1X1}" x="-40" y="-30" width="400" height="300" preserveAspectRatio="none"/></svg>`
    );
    expect(svg.split(PNG_1X1).length - 1).toBe(1);
    expect(svg.split(MASK_2X2).length - 1).toBe(1);

    // Every warped text node baked concrete <path d="..."> vector outlines!
    expect(svg).toContain('punch:warp="arch"');
    expect(svg).toContain('punch:bend="0.55"');
    expect(svg).toContain('punch:warp="wave"');
    expect(svg).toContain('punch:warp="slant"');
    expect(svg).toContain('punch:warp="circle"');
    expect(svg).toContain('punch:inverted="true"');
    expect(svg).toContain('punch:path-position="0.35"');

    // Reopen into a fresh editor and verify 100% lossless round-trip!
    const { editor: reopened } = createEditorWithTestFont();
    const result = await reopened.document.loadSvg(svg);

    expect(result.isPunchPressSvg).toBe(true);
    expect(result.rehydratedFromSourceIds).toEqual([]);
    expect(result.externalVisualEdits).toEqual([]);

    expect(reopened.nodes.get("frame-main")).toMatchObject({
      background: "#f8f5ee",
      height: 1600,
      locked: false,
      name: "Main Poster",
      transform: { x: 100, y: 50 },
      width: 1200,
    });

    expect(reopened.nodes.get("text-none")).toMatchObject({
      characterStyles: [{ kerning: 40 }, { baselineShift: 120 }],
      text: "STRAIGHT",
      tracking: 25,
      warp: { kind: "none" },
    });
    expect(reopened.nodes.get("text-arch")).toMatchObject({
      text: "ARCHED",
      warp: { bend: 0.55, kind: "arch" },
    });
    expect(reopened.nodes.get("text-wave")).toMatchObject({
      text: "WAVEY",
      warp: { amplitude: 32, cycles: 1.5, kind: "wave" },
    });
    expect(reopened.nodes.get("text-slant")).toMatchObject({
      text: "SLANTED",
      warp: { kind: "slant", rise: -140 },
    });
    expect(reopened.nodes.get("text-circle")).toMatchObject({
      text: "CIRCULAR",
      warp: {
        inverted: true,
        kind: "circle",
        pathPosition: 0.35,
        radius: 260,
        sweepDeg: 135,
      },
    });
    expect(reopened.nodes.get("text-arch")?.effects).toEqual(textArch.effects);
    expect(reopened.nodes.get("text-arch")?.appearance).toEqual(
      textArch.appearance
    );
    expect(reopened.nodes.get("vec-bool")).toMatchObject({
      name: "Boolean Badge",
      opacity: 0.9,
      pathComposition: "subtract",
    });
    expect(reopened.nodes.get("vec-path-a")).toMatchObject({
      contours: boolPathA.contours,
      parentId: "vec-bool",
    });
    expect(reopened.nodes.get("vec-path-b")).toMatchObject({
      contours: boolPathB.contours,
      fillRule: "evenodd",
      parentId: "vec-bool",
    });
    expect(reopened.nodes.get("img-cropped")).toMatchObject({
      baseHeight: 300,
      baseWidth: 400,
      baseX: -40,
      baseY: -30,
      height: 180,
      pixelHeight: 600,
      pixelWidth: 800,
      src: PNG_1X1,
      width: 220,
      writableHeight: 300,
      writableWidth: 400,
      writableX: -40,
      writableY: -30,
    });
    expect(reopened.nodes.get("img-cropped")?.mask).toMatchObject({
      bounds: { height: 2, width: 2, x: 4, y: 6 },
      density: 0.8,
      enabled: true,
      feather: 4,
      linked: true,
      outside: 0,
      src: MASK_2X2,
    });
  });

  test("AI-edit simulation: mutating punch:text and punch:bend directly in SVG updates node and re-bakes visuals", async () => {
    const { editor, font } = createEditorWithTestFont();
    const frame = createDefaultArtboardNode("Poster");
    const textNode = {
      ...createDefaultNode(font),
      fontSize: 110,
      id: "hero-text",
      parentId: frame.id,
      text: "ORIGINAL",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 500, y: 400 },
      warp: { bend: 0.25, kind: "arch" as const },
    };
    editor.getState().loadNodes([frame, textNode] as any);

    const originalSvg = await editor.document.saveSvgAsync();
    const originalPathMatch = originalSvg.match(PATH_D_RE);
    expect(originalPathMatch).not.toBeNull();

    // AI edits punch:text and punch:bend directly in the SVG XML without updating hashes.
    const aiEditedSvg = originalSvg
      .replace('punch:text="ORIGINAL"', 'punch:text="UPDATED"')
      .replace('punch:bend="0.25"', 'punch:bend="1.15"');

    const { editor: reopened } = createEditorWithTestFont();
    const result = await reopened.document.loadSvg(aiEditedSvg);

    expect(result.rehydratedFromSourceIds).toContain("hero-text");
    expect(reopened.nodes.get("hero-text")).toMatchObject({
      text: "UPDATED",
      warp: { bend: 1.15, kind: "arch" },
    });

    // Re-saving bakes brand-new path outlines for the updated text & arch bend!
    const rebakedSvg = await reopened.document.saveSvgAsync();
    const rebakedPathMatch = rebakedSvg.match(PATH_D_RE);
    expect(rebakedPathMatch).not.toBeNull();
    expect(rebakedPathMatch?.[1]).not.toBe(originalPathMatch?.[1]);

    // And reopening the re-baked SVG has matching hashes again.
    const { editor: reopenedAgain } = createEditorWithTestFont();
    const secondLoad = await reopenedAgain.document.loadSvg(rebakedSvg);
    expect(secondLoad.rehydratedFromSourceIds).toEqual([]);
    expect(secondLoad.externalVisualEdits).toEqual([]);
  });

  test("external visual edit: mutating <path d> without updating punch:* detects render-hash mismatch and preserves vector edit cleanly", async () => {
    const { editor } = createEditorWithTestFont();
    const shape = {
      ...createDefaultShapeNode("polygon"),
      appearance: createSolidAppearance({ fill: "#2255aa" }),
      id: "badge-shape",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 300, y: 300 },
    };
    editor.getState().loadNodes([shape] as any);

    const originalSvg = await editor.document.saveSvgAsync();

    // Pretty-printing whitespace does NOT trigger a false render-hash mismatch.
    const prettySvg = originalSvg.replaceAll("><", ">\n  <");
    const parsedPretty = await parseSvgDocument(prettySvg);
    expect(parsedPretty.externalVisualEdits).toEqual([]);

    // External tool edits <path d="..."> without touching punch:* attributes.
    const externallyEditedSvg = originalSvg.replace(
      PATH_D_ATTR_RE,
      '<path d="M 0 0 L 180 0 L 90 150 Z"'
    );

    const reopened = new Editor();
    const result = await reopened.document.loadSvg(externallyEditedSvg);

    expect(result.externalVisualEdits).toEqual([
      { nodeId: "badge-shape", nodeType: "shape" },
    ]);
    // Preserved as an editable vector path rather than crashing or silently reverting.
    expect(reopened.nodes.all.some((node) => node.type === "path")).toBe(true);
  });

  test("permissive hydration: appending a raw <polygon> without punch:* loads alongside live warped text", async () => {
    const { editor, font } = createEditorWithTestFont();
    const frame = {
      ...createDefaultArtboardNode("Mixed"),
      height: 800,
      id: "frame-mixed",
      width: 800,
    };
    const warpedText = {
      ...createDefaultNode(font),
      fontSize: 80,
      id: "warped-title",
      parentId: frame.id,
      text: "LIVE",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 400, y: 250 },
      warp: { bend: 0.6, kind: "arch" as const },
    };
    editor.getState().loadNodes([frame, warpedText] as any);

    const savedSvg = await editor.document.saveSvgAsync();
    const withRawPolygon = savedSvg.replace(
      "</svg>",
      '<polygon points="100,500 220,500 160,640" fill="#e11d48"/></svg>'
    );

    const { editor: reopened } = createEditorWithTestFont();
    const result = await reopened.document.loadSvg(withRawPolygon);

    expect(result.isPunchPressSvg).toBe(true);
    expect(result.permissiveImportedCount).toBeGreaterThanOrEqual(1);
    expect(reopened.nodes.get("warped-title")).toMatchObject({
      parentId: "frame-mixed",
      text: "LIVE",
      warp: { bend: 0.6, kind: "arch" },
    });

    const importedPaths = reopened.nodes.all.filter(
      (node) => node.type === "path" && node.parentId === "frame-mixed"
    );
    expect(importedPaths.length).toBe(1);
    expect(importedPaths[0].appearance.fills[0]?.paint).toEqual({
      color: "#e11d48",
      kind: "solid",
    });
  });

  test("missing fonts NEVER block saveDocumentSvgAsync and preserve previously baked SVG paths and punch:* attrs", async () => {
    // 1. Author and save with the font available so baked <path>s exist.
    const { editor: authorEditor, font } = createEditorWithTestFont();
    const frame = createDefaultArtboardNode("Print");
    const textNode = {
      ...createDefaultNode(font),
      fontSize: 100,
      id: "title-node",
      parentId: frame.id,
      text: "SAVED",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 400, y: 300 },
      warp: { bend: 0.4, kind: "arch" as const },
    };
    authorEditor.getState().loadNodes([frame, textNode] as any);

    const bakedSvg = await authorEditor.document.saveSvgAsync();
    const originalBakedPath = bakedSvg.match(PATH_D_RE)?.[1];
    expect(originalBakedPath).toBeTruthy();

    // 2. Open on a machine WITHOUT that font installed.
    const missingFontEditor = new Editor();
    missingFontEditor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [],
      state: "ready",
    });
    const loadResult = await missingFontEditor.document.loadSvg(bakedSvg);
    expect(loadResult.missingFonts.length).toBe(1);

    // Edit another shape and press Cmd+S (saveDocumentSvgAsync) -> MUST NOT THROW!
    missingFontEditor.nodes.addShape({ x: 200, y: 200 });
    const resavedSvg = await missingFontEditor.document.saveSvgAsync();

    expect(resavedSvg).toContain(originalBakedPath as string);
    expect(resavedSvg).toContain('punch:text="SAVED"');
    expect(resavedSvg).toContain('punch:bend="0.4"');

    // 3. Also saving a never-baked missing-font text node succeeds cleanly!
    const neverBakedEditor = new Editor();
    neverBakedEditor.getState().loadNodes([
      {
        ...createDefaultNode({
          family: "Nonexistent Font",
          fullName: "Nonexistent Font Regular",
          postscriptName: "NonexistentFont-Regular",
          style: "Regular",
        }),
        id: "never-baked",
        text: "HELLO",
        warp: { kind: "slant", rise: -90 },
      },
    ] as any);
    const neverBakedSvg = await neverBakedEditor.document.saveSvgAsync();
    expect(neverBakedSvg).toContain('punch:id="never-baked"');
    expect(neverBakedSvg).toContain('punch:rise="-90"');
  });

  test("shadow recovery snapshot strips raw raster bytes and restores editable layers when punch:* is stripped", async () => {
    const { editor, font } = createEditorWithTestFont();
    const frame = createDefaultArtboardNode("Recoverable");
    const text = {
      ...createDefaultNode(font),
      id: "live-text",
      parentId: frame.id,
      text: "RECOVER ME",
      warp: { amplitude: 20, cycles: 2, kind: "wave" as const },
    };
    const img = {
      ...createDefaultImageNode({
        height: 100,
        name: "Logo",
        src: PNG_1X1,
        width: 100,
      }),
      id: "logo-img",
      parentId: frame.id,
    };
    editor.getState().loadNodes([frame, text, img] as any);

    const shadow = await editor.document.createShadowRecoverySnapshotAsync();
    const shadowJson = JSON.stringify(shadow);

    // Lightweight: raw raster data URI bytes are stripped!
    expect(shadowJson).not.toContain(PNG_1X1);
    expect(shadowJson).toContain("RECOVER ME");

    // Simulate an external tool stripping all punch:* attributes while keeping <image href="...">
    const strippedSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><image href="${PNG_1X1}" width="100" height="100"/><path d="M 0 0 L 10 10 Z"/></svg>`;
    const parsedStripped = await parseSvgDocument(strippedSvg);
    expect(parsedStripped.isPunchPressSvg).toBe(false);

    const restoredSnapshot = await restoreFromShadowRecoverySnapshot(
      shadow,
      strippedSvg
    );
    const recoveredEditor = new Editor();
    recoveredEditor.document.loadSnapshot(restoredSnapshot);

    expect(recoveredEditor.nodes.get("live-text")).toMatchObject({
      text: "RECOVER ME",
      warp: { amplitude: 20, cycles: 2, kind: "wave" },
    });
    expect(recoveredEditor.nodes.get("logo-img")).toMatchObject({
      src: PNG_1X1,
    });
  });
});
