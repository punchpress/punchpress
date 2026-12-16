import { expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import {
  DEFAULT_LOCAL_FONT,
  getSnapshotNodes,
  parsePunchFile,
} from "@punchpress/punch-schema";

const setup = async () => {
  const editor = new Editor();
  const bytes = await Bun.file(
    new URL(
      import.meta
        .resolve("@fontsource/source-sans-pro/files/source-sans-pro-all-400-normal.woff")
    )
  ).arrayBuffer();
  editor.nodes.fonts.setBytesLoader(async () => bytes);
  await editor.fonts.loadFontForExport(DEFAULT_LOCAL_FONT);
  editor.nodes.fonts.setBundled([DEFAULT_LOCAL_FONT]);
  editor.getState().loadNodes(
    ["first", "second"].map((id) => ({
      id,
      type: "text" as const,
      parentId: "root",
      visible: id === "first",
      text: "123",
      tracking: 20,
      font: DEFAULT_LOCAL_FONT,
      fontSize: 100,
      appearance: createSolidAppearance({ fill: "#121212" }),
      transform: { rotation: 0, x: 0, y: 0, scaleX: 1, scaleY: 1 },
      warp: { kind: "arch" as const, bend: 0.4 },
    }))
  );
  editor.selection.select("first");
  return editor;
};
test("audition leaves the document alone and replacing an exact face includes hidden text in one undo", async () => {
  const editor = await setup();
  const fonts = editor.nodes.fonts;
  const other = { ...DEFAULT_LOCAL_FONT, postscriptName: "Other" };
  await editor.fonts.loadFontForExport(other);
  const before = editor.document.serialize();
  fonts.audition(other);
  expect(fonts.getAudition("first")?.font).toEqual(other);
  expect(editor.document.serialize()).toBe(before);
  editor.selection.select("second");
  expect(fonts.getAudition("first")).toBeNull();
  fonts.audition(null);
  expect(fonts.replace(DEFAULT_LOCAL_FONT, other)).toBe(true);
  expect(fonts.usage()).toEqual([{ font: other, count: 2 }]);
  editor.history.undo();
  expect(editor.document.serialize()).toBe(before);
});
test("a real OpenType numeral changes the warped outline, survives save and follows its character", async () => {
  const editor = await setup();
  const fonts = editor.nodes.fonts;
  const originalSvg = await editor.document.export();
  const before = editor.nodes.getGeometry("first")?.paths;
  const alt = fonts.alternates(0).find((item) => item.tag === "numr");
  expect(alt).toBeDefined();
  expect(fonts.applyAlternate(0, alt?.key)).toBe(true);
  expect(editor.nodes.getGeometry("first")?.paths).not.toEqual(before);
  const alternateSvg = await editor.document.export();
  expect(alternateSvg).not.toEqual(originalSvg);
  const reopened = await setup();
  await reopened.document.loadSvg(await editor.document.saveSvgAsync());
  expect(reopened.nodes.get("first")).toMatchObject({
    characterStyles: [{ alternate: alt?.key }],
  });
  expect(await reopened.document.export()).toEqual(alternateSvg);
  editor.tools.textEditing.start(editor.nodes.get("first"));
  expect(fonts.insertGlyph(0, "É")).toBe(true);
  expect(editor.tools.textEditing.nodeId).toBeNull();
  const node = getSnapshotNodes(
    parsePunchFile(editor.document.serialize())
  ).find((item) => item.id === "first");
  expect(node).toMatchObject({
    text: "É123",
    characterStyles: [{}, { alternate: alt?.key }],
  });
  editor.history.undo();
  expect(editor.nodes.get("first")).toMatchObject({
    text: "123",
    characterStyles: [{ alternate: alt?.key }],
  });
});

test("loading a non-document audition font does not bump global fontRevision or invalidate unrelated node geometry", async () => {
  const editor = await setup();
  editor.nodes.addShape({ x: 300, y: 300 });
  const shapeId = editor.selection.id!;
  editor.selection.select("first");

  const initialRevision = editor.nodes.fonts.revision;
  const shapeGeomBefore = editor.nodes.getGeometry(shapeId);
  const textGeomBefore = editor.nodes.getGeometry("first");
  expect(shapeGeomBefore).not.toBeNull();
  expect(textGeomBefore).not.toBeNull();

  const auditionFont = {
    ...DEFAULT_LOCAL_FONT,
    family: "AuditionOnlyFont",
    fullName: "AuditionOnlyFont Regular",
    postscriptName: "AuditionOnlyFont-Regular",
  };

  let fontStateEvents = 0;
  const unsubscribeFont = editor.nodes.fonts.subscribeFontState(
    auditionFont,
    () => {
      fontStateEvents += 1;
    }
  );
  let interactionEvents = 0;
  const unsubscribeInteraction = editor.selection.preview.subscribeInteraction(
    () => {
      interactionEvents += 1;
    }
  );

  editor.nodes.fonts.audition(auditionFont);
  await editor.fonts.loadIntoCache(auditionFont);

  unsubscribeFont();
  unsubscribeInteraction();

  expect(editor.nodes.fonts.revision).toBe(initialRevision);
  expect(fontStateEvents).toBeGreaterThanOrEqual(1);
  expect(interactionEvents).toBeGreaterThanOrEqual(1);
  expect(editor.nodes.getGeometry(shapeId)).toBe(shapeGeomBefore);
  expect(editor.nodes.getGeometry("first")).toBe(textGeomBefore);
});

test("non-text and other-font text nodes preserve geometry identity when a document font loads", async () => {
  const editor = await setup();
  editor.nodes.addShape({ x: 300, y: 300 });
  const shapeId = editor.selection.id!;

  const secondFont = {
    ...DEFAULT_LOCAL_FONT,
    family: "SecondDocFont",
    fullName: "SecondDocFont Regular",
    postscriptName: "SecondDocFont-Regular",
  };
  editor.nodes.update("second", { font: secondFont, visible: true });

  const shapeGeomBefore = editor.nodes.getGeometry(shapeId);
  const firstTextGeomBefore = editor.nodes.getGeometry("first");
  const revisionBefore = editor.nodes.fonts.revision;

  await editor.fonts.loadIntoCache(secondFont);

  expect(editor.nodes.fonts.revision).toBe(revisionBefore + 1);
  expect(editor.nodes.getGeometry(shapeId)).toBe(shapeGeomBefore);
  expect(editor.nodes.getGeometry("first")).toBe(firstTextGeomBefore);
  expect(editor.nodes.getGeometry("second")?.ready).toBe(true);
});
