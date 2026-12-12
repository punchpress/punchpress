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
import type { Editor } from "../../editor";
import { getTopmostArtboardAtPoint } from "../../nodes/artboard/artboard-hit-test";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";
import { importSvg } from "../import/svg/import-svg";
import type { SvgImportResult } from "../import/svg/svg-import-types";

// Default `svg-text` handler: imports the SVG as editable layers, inserts
// assets and nodes as one undo step on top of the artboard under the point
// (or the page), and selects the new group. New pixels go to the host asset
// store first, so undo and redo keep the uploaded src. The report goes back
// to the caller; the engine shows nothing.
export const putSvgText = async (
  editor: Editor,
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

  const assets = await Promise.all(
    result.records.assets
      .filter((asset) => !editor.store.has(asset.id))
      .map((asset) => editor.assets.uploadPixels(asset))
  );

  finishEditingIfNeeded(editor);
  const parentId =
    (point && getTopmostArtboardAtPoint(editor, point)?.id) || ROOT_PARENT_ID;
  const nodes = result.records.nodes.map((node) =>
    node.id === result.rootId
      ? { ...node, index: getTopIndex(editor, parentId), parentId }
      : node
  );
  editor.run(() => {
    editor.store.put([...assets, ...nodes]);
  });
  editor.select(result.rootId);

  const uploaded = new Map(assets.map((asset) => [asset.id, asset]));

  return {
    ...result,
    records: {
      assets: result.records.assets.map(
        (asset) => uploaded.get(asset.id) ?? asset
      ),
      nodes,
    },
  };
};

const getTopIndex = (editor: Editor, parentId: string) => {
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
const resolveEditorFont = (editor: Editor, font: LocalFontDescriptor) => {
  const faceId = getFontFaceKeyId(getFontFaceKey(font));
  const installed = editor.availableFonts.find(
    (option: LocalFontDescriptor) =>
      getFontFaceKeyId(getFontFaceKey(option)) === faceId
  );

  if (installed) {
    return createLocalFontDescriptor(installed);
  }

  return findFontFace(editor.fonts.fontFaces, font) ? font : null;
};
