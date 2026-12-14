import {
  ROOT_PARENT_ID,
  type NodeDocument,
  MissingDocumentFontsError,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  getSubtreeNodeIds,
  createOutputInkReader,
  getDocumentInkSource,
  unionBounds,
} from "../nodes";
import { getOutputNodes } from "./document-output";
import { buildGeometryByIdInternal } from "./export-geometry";
import { buildSvgExport } from "./svg-export/svg-export";

export const exportLayers = async (
  editor: Editor,
  ids: readonly string[],
  { transparent = false }: { transparent?: boolean } = {}
) => {
  if (editor.tools.textEditing.nodeId) editor.tools.textEditing.finalize();
  await editor.rasterCheckpoints.flush();
  const all = editor.nodes.all;
  const included = new Set(ids.flatMap((id) => getSubtreeNodeIds(all, id)));
  const nodes = (await getOutputNodes(editor, included)).map((node) => {
    if (transparent && node.type === "artboard")
      return { ...node, background: null };
    return node;
  });
  const missing = editor.nodes.fonts.getMissing(ids);
  if (missing.length) throw new MissingDocumentFontsError(missing);
  const roots = nodes.filter(
    (node) => !included.has(node.parentId) && node.visible !== false
  );
  const geometry = await buildGeometryByIdInternal(
    nodes,
    (font) => editor.fonts.loadFontForExport(font),
    false
  );
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const readInk = createOutputInkReader(
    getDocumentInkSource(nodes, geometry, (id) => byId.get(id))
  );
  const bounds = unionBounds(
    roots.flatMap((node) => {
      const box =
        node.type === "artboard" ? frameBounds(node) : readInk(node.id);
      return box ? [box] : [];
    })
  );
  if (!bounds || !bounds.width || !bounds.height)
    throw new Error("Select at least one visible layer to export.");
  const { width, height, minX: offsetX, minY: offsetY } = bounds;
  const svg = buildSvgExport(nodes, geometry, {
    width,
    height,
    offsetX,
    offsetY,
    rootId: ROOT_PARENT_ID,
    rootNodes: roots,
    background: null,
    editable: false,
  });
  return { svg, width, height };
};

const frameBounds = ({
  width,
  height,
  transform: { x, y },
}: Extract<NodeDocument, { type: "artboard" }>) => ({
  width,
  height,
  minX: x,
  minY: y,
  maxX: x + width,
  maxY: y + height,
});
