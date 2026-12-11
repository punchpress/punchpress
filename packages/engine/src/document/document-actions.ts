import {
  createSnapshotFromNodes,
  MissingDocumentFontsError,
  parsePunchFile,
  serializePunchFile,
} from "@punchpress/punch-schema";
import { finishEditingIfNeeded } from "../editing/editing-actions";
import { withOutputMask } from "../masks/mask-surfaces";
import { recordPerfSpan } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import { toSerializableDocumentNodes } from "../nodes/vector/vector-document-conversion";
import { snapshotRasterNode } from "../raster/snapshot-raster-node";
import { exportArtboardSvg, exportDesignDocument } from "./export";
import { getSnapshotWithNodes, loadDocumentSnapshot } from "./snapshot";

const getOutputNodes = async (editor) => {
  const startedAt = getNow();
  const nodes = [];
  const committedDocumentNodes =
    editor.rasterStrokeRuntime.getCommittedDocumentNodes();

  for (const committedNode of committedDocumentNodes) {
    const node = withOutputMask(editor, committedNode);

    if (node.type !== "image") {
      nodes.push(node);
      continue;
    }

    const snapshot = await snapshotRasterNode(editor, node);

    if (!snapshot) {
      nodes.push(node);
      continue;
    }

    nodes.push({
      ...node,
      baseHeight: snapshot.bounds.height,
      baseWidth: snapshot.bounds.width,
      baseX: snapshot.bounds.x,
      baseY: snapshot.bounds.y,
      mimeType: "image/png",
      pixelHeight: snapshot.pixelHeight,
      pixelWidth: snapshot.pixelWidth,
      src: snapshot.src,
    });
  }
  const endedAt = getNow();

  recordPerfSpan({
    depth: 0,
    durationMs: endedAt - startedAt,
    endMs: endedAt,
    label: PERF_SPANS.rasterDocumentSnapshot,
    startMs: startedAt,
  });

  return toSerializableDocumentNodes(nodes);
};

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

// Paint-ordered output nodes (raster pixels flushed from their surfaces)
// and the v1 file they serialize to.
export const getDocumentAsync = async (editor) => {
  if (editor.editingNodeId) {
    editor.finalizeEditing();
  }

  await editor.rasterCheckpoints.flush();
  const nodes = await getOutputNodes(editor);

  return {
    contents: serializePunchFile(getSnapshotWithNodes(editor, nodes)),
    nodes,
  };
};

export const exportDocument = async (editor) => {
  const missingFonts = editor.getMissingFonts();

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  return exportDesignDocument(await getDocumentAsync(editor), (font) =>
    editor.fonts.loadFontForExport(font)
  );
};

export const exportSelectedArtboardSvg = async (
  editor,
  artboardId = editor.selectedNodeId,
  options: { metadata?: boolean } = {}
) => {
  const node = editor.getNode(artboardId);

  if (node?.type !== "artboard") {
    return null;
  }

  const missingFonts = editor.getMissingFonts();

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  return exportArtboardSvg(
    await getDocumentAsync(editor),
    node.id,
    (font) => editor.fonts.loadFontForExport(font),
    options
  );
};

export const loadDocument = (editor, contents) => {
  loadDocumentSnapshot(editor, parsePunchFile(contents));

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(editor.nodes.map((node) => node.id));
  }

  return {
    catalogState: editor.fontCatalogState,
    missingFonts: editor.getMissingFonts(),
    replacementFont: null,
  };
};

// Every lane is replaced: a new document carries no comments, assets or
// metadata over from the last one.
export const newDocument = (editor) => {
  finishEditingIfNeeded(editor);
  loadDocumentSnapshot(editor, createSnapshotFromNodes([]));
};

export const serializeDocument = (editor) => {
  return serializePunchFile(
    getSnapshotWithNodes(
      editor,
      toSerializableDocumentNodes(
        editor.nodes.map((node) => withOutputMask(editor, node))
      )
    )
  );
};

export const serializeDocumentAsync = async (editor) =>
  (await getDocumentAsync(editor)).contents;
