import {
  createLocalFontDescriptor,
  findFontFace,
  getFontFaceKey,
  getFontFaceKeyId,
  type LocalFontDescriptor,
  type NodeRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { compareIndexKeys, getIndexBetween } from "@punchpress/store";
import { finishEditingIfNeeded } from "../editing/editing-actions";
import { importSvg } from "../import/svg/import-svg";
import type { SvgImportResult } from "../import/svg/svg-import-types";
import { getTopmostArtboardAtPoint } from "../nodes/artboard/artboard-hit-test";

// Default `svg-text` handler: imports the SVG as editable layers, inserts
// assets and nodes as one undo step on top of the artboard under the point
// (or the page), selects the new group, and hands new pixels to the asset
// store. The report goes back to the caller; the engine shows nothing.
export const putSvgText = async (
  editor,
  {
    name,
    point,
    text,
  }: { name?: string; point?: { x: number; y: number } | null; text: string }
): Promise<SvgImportResult> => {
  const result = await importSvg(text, {
    name,
    resolveFont: (font) => resolveEditorFont(editor, font),
    target: point ? { kind: "point", x: point.x, y: point.y } : undefined,
  });

  if (!result.rootId) {
    return result;
  }

  finishEditingIfNeeded(editor);
  const parentId =
    (point && getTopmostArtboardAtPoint(editor, point)?.id) || ROOT_PARENT_ID;
  const nodes = result.records.nodes.map((node) =>
    node.id === result.rootId
      ? { ...node, index: getTopIndex(editor, parentId), parentId }
      : node
  );
  const assets = result.records.assets.filter(
    (asset) => !editor.store.has(asset.id)
  );

  editor.run(() => {
    editor.store.put([...assets, ...nodes]);
  });
  editor.select(result.rootId);

  for (const asset of assets) {
    editor.assets.upload(asset);
  }

  return { ...result, records: { ...result.records, nodes } };
};

const getTopIndex = (editor, parentId: string) => {
  let top: string | null = null;

  for (const record of editor.store.allRecords()) {
    if (
      record.typeName === "node" &&
      record.parentId === parentId &&
      (top === null || compareIndexKeys((record as NodeRecord).index, top) > 0)
    ) {
      top = (record as NodeRecord).index;
    }
  }

  return getIndexBetween(top, null);
};

// An installed face with the same family, weight, and style wins; a host
// font face keeps the requested descriptor; anything else is missing.
const resolveEditorFont = (editor, font: LocalFontDescriptor) => {
  const faceId = getFontFaceKeyId(getFontFaceKey(font));
  const installed = editor.availableFonts.find(
    (option) => getFontFaceKeyId(getFontFaceKey(option)) === faceId
  );

  if (installed) {
    return createLocalFontDescriptor(installed);
  }

  return findFontFace(editor.fonts.fontFaces, font) ? font : null;
};
