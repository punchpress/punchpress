import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  createPunchFileFromNodes,
  getLocalFontId,
  getSnapshotNodes,
  MissingDocumentFontsError,
  parsePunchFile,
} from "@punchpress/punch-schema";

const INTENDED_FONT = {
  family: "Fixture Serif",
  fullName: "Fixture Serif Regular",
  postscriptName: "FixtureSerif-Regular",
  style: "Regular",
};

const REPLACEMENT_FONT = {
  family: "Fixture Sans",
  fullName: "Fixture Sans Regular",
  postscriptName: "FixtureSans-Regular",
  style: "Regular",
};

const createFontFixtureNode = (font = INTENDED_FONT) => ({
  appearance: createSolidAppearance({ fill: "#222222" }),
  font,
  fontSize: 120,
  id: "font-fixture",
  opacity: 1,
  parentId: "root",
  text: "PRESERVE ME",
  tracking: 0,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 100, y: 200 },
  type: "text" as const,
  visible: true,
  warp: { kind: "none" as const },
});

const documentContents = createPunchFileFromNodes([createFontFixtureNode()]);

const catalog = (state: "action-required" | "permission-denied" | "ready") => ({
  error: state === "permission-denied" ? "Local font access was denied." : "",
  fonts: [],
  state,
});

describe("unresolved document fonts", () => {
  test.each([
    ["action-required", "action-required"],
    ["permission-denied", "permission-denied"],
    ["ready", "missing"],
  ] as const)(
    "preserves the intended font while the catalog is %s",
    (state, expectedAvailability) => {
      const editor = new Editor();
      editor.nodes.fonts.applyLocalCatalog(catalog(state));

      const resolution = editor.document.load(documentContents);

      expect(resolution.missingFonts).toEqual([INTENDED_FONT]);
      expect(resolution.replacementFont).toBeNull();
      expect(editor.nodes.fonts.getAvailability(INTENDED_FONT)).toBe(
        expectedAvailability
      );
      expect(editor.nodes.all[0]?.font).toEqual(INTENDED_FONT);
      expect(
        getSnapshotNodes(parsePunchFile(editor.document.serialize()))[0].font
      ).toEqual(INTENDED_FONT);
    }
  );

  test("later availability restores the intended font without changing saved data", () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog(catalog("action-required"));
    editor.document.load(documentContents);
    const saved = editor.document.serialize();

    editor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [{ ...INTENDED_FONT, id: "fixtureserif-regular" }],
      state: "ready",
    });

    expect(editor.availableFonts[0]?.postscriptName).toBe(
      INTENDED_FONT.postscriptName
    );
    expect(editor.nodes.fonts.getAvailability(INTENDED_FONT)).toBe("available");
    expect(editor.document.serialize()).toBe(saved);

    const reopened = new Editor();
    reopened.nodes.fonts.applyLocalCatalog(catalog("permission-denied"));
    reopened.document.load(saved);
    expect(reopened.nodes.all[0]?.font).toEqual(INTENDED_FONT);
  });

  test("only an explicit font selection changes the document", () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [{ ...REPLACEMENT_FONT, id: "fixturesans-regular" }],
      state: "ready",
    });
    editor.document.load(documentContents);

    editor.selection.select("font-fixture");
    editor.selection.setProperty("font", REPLACEMENT_FONT);

    expect(
      getSnapshotNodes(parsePunchFile(editor.document.serialize()))[0].font
    ).toEqual(REPLACEMENT_FONT);
  });

  test("does not reuse old glyphs when the same node loads an unresolved font", () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog({
      error: "",
      fonts: [{ ...INTENDED_FONT, id: getLocalFontId(INTENDED_FONT) }],
      state: "ready",
    });
    editor.document.load(documentContents);
    editor.fonts.cache.set(getLocalFontId(INTENDED_FONT), {
      descriptor: INTENDED_FONT,
      font: {
        charToGlyph: () => ({
          advanceWidth: 500,
          getPath: () => ({
            commands: [
              { type: "M", x: 0, y: 0 },
              { type: "L", x: 40, y: 0 },
              { type: "L", x: 40, y: 80 },
              { type: "L", x: 0, y: 80 },
              { type: "Z" },
            ],
            toPathData: () => "M0 0L40 0L40 80L0 80Z",
          }),
        }),
        unitsPerEm: 1000,
      },
      status: "ready",
    });
    editor.getState().bumpFontRevision();
    expect(editor.nodes.getRenderGeometry("font-fixture")?.ready).toBe(true);

    editor.document.load(
      createPunchFileFromNodes([createFontFixtureNode(REPLACEMENT_FONT)])
    );

    const geometry = editor.nodes.getRenderGeometry("font-fixture");
    expect(geometry?.ready).toBe(false);
    expect(
      editor.nodes.fonts.getTextFallbackPreview(editor.nodes.all[0], geometry)
    ).not.toBeNull();
  });

  test("export remains blocked until the intended font becomes available", async () => {
    const editor = new Editor();
    editor.nodes.fonts.applyLocalCatalog(catalog("action-required"));
    editor.document.load(documentContents);

    await expect(editor.document.export()).rejects.toThrow(
      MissingDocumentFontsError
    );
  });
});

describe("host font faces", () => {
  test("a font the host supplies is not flagged missing", () => {
    const editor = new Editor({
      fontFaces: [
        {
          family: "Fixture Serif",
          src: { format: "truetype", url: "https://fonts.example/serif.ttf" },
          style: "normal",
          weight: "400",
        },
      ],
    });
    editor.nodes.fonts.applyLocalCatalog(catalog("ready"));

    expect(editor.document.load(documentContents).missingFonts).toEqual([]);
  });
});
