import {
  createSnapshotFromNodes,
  MissingDocumentFontsError,
  parsePunchFile,
  type PunchRecord,
  serializePunchFile,
} from "@punchpress/punch-schema";
import { finishEditingIfNeeded } from "../editing/editing-actions";
import { withOutputMask } from "../masks/mask-surfaces";
import { toSerializableDocumentNodes } from "../nodes/vector/vector-document-conversion";
import { recordPerfSpan } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import { snapshotRasterNode } from "../raster/snapshot-raster-node";
import {
  exportArtboardSvg,
  exportDesignDocument,
  saveDesignDocumentSvg,
} from "./export";
import { getSnapshotWithNodes, loadDocumentSnapshot } from "./snapshot";
import {
  buildFolderWorkspaceBundle,
  type FolderWorkspaceBundle,
  type OpenedFolderContents,
  parseFolderWorkspace,
} from "./svg-document/folder-workspace";
import {
  buildFrameExportBundle,
  type FrameExportBundle,
} from "./svg-document/frame-export-bundle";
import {
  type OpenedMultiFileCanvas,
  parseMultiFileCanvas,
} from "./svg-document/multi-file-open";
import {
  type ParseSvgDocumentOptions,
  parseSvgDocument,
} from "./svg-document/parse-svg-document";
import { createShadowRecoverySnapshot } from "./svg-document/shadow-recovery";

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

const getCommentRecords = (snapshot): PunchRecord[] => {
  return Object.values(snapshot.store).filter(
    (record): record is PunchRecord =>
      Boolean(record) &&
      typeof record === "object" &&
      "typeName" in record &&
      (record.typeName === "comment-thread" || record.typeName === "comment")
  );
};

// Paint-ordered output nodes (raster pixels flushed from their surfaces)
// and the snapshot they serialize to.
export const getDocumentAsync = async (editor) => {
  if (editor.editingNodeId) {
    editor.finalizeEditing();
  }

  await editor.rasterCheckpoints.flush();
  const nodes = await getOutputNodes(editor);
  const snapshot = getSnapshotWithNodes(editor, nodes);

  return {
    commentRecords: getCommentRecords(snapshot),
    contents: serializePunchFile(snapshot),
    nodes,
    snapshot,
  };
};

// Saves the current document as a standalone dual-layer editable SVG.
// Never throws MissingDocumentFontsError: unresolved text nodes keep their
// previously baked <path> subtree (or empty visuals) and all punch:* attrs.
export const saveDocumentSvgAsync = async (editor): Promise<string> => {
  const doc = await getDocumentAsync(editor);

  return saveDesignDocumentSvg(
    doc,
    (font) => editor.fonts.loadFontForExport(font),
    {
      fallbackVisuals: editor.bakedVisualsByNodeId,
    }
  );
};

// Builds a plain-folder workspace bundle (punchpress.json, per-frame SVGs,
// optional pasteboard.svg, SHA-256 deduplicated assets/ and fonts/).
export const buildFolderWorkspaceAsync = async (
  editor
): Promise<FolderWorkspaceBundle> => {
  const doc = await getDocumentAsync(editor);

  return buildFolderWorkspaceBundle({
    commentRecords: doc.commentRecords,
    fallbackVisuals: editor.bakedVisualsByNodeId,
    loadFont: (font) => editor.fonts.loadFontForExport(font),
    nodes: doc.nodes,
    readFontBytes: (font) => editor.fonts.readFontBytes(font),
  });
};

// Builds a frame-scoped export bundle for one or more selected frames with
// SHA-256 deduplicated assets/ and fonts/ used only by those frames.
export const buildFrameExportBundleAsync = async (
  editor,
  frameIds: readonly string[],
  options: { includeSvg?: boolean } = {}
): Promise<FrameExportBundle> => {
  const doc = await getDocumentAsync(editor);

  return buildFrameExportBundle({
    fallbackVisuals: editor.bakedVisualsByNodeId,
    frameIds,
    includeSvg: options.includeSvg ?? true,
    loadFont: (font) => editor.fonts.loadFontForExport(font),
    nodes: doc.nodes,
    readFontBytes: (font) => editor.fonts.readFontBytes(font),
  });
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
  options: { metadata?: boolean; background?: string | null } = {}
) => {
  const node = editor.getNode(artboardId);

  if (node?.type !== "artboard") {
    return null;
  }

  const missingFonts = editor.getMissingFonts();

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  const document = await getDocumentAsync(editor);
  if (options.background !== undefined) {
    document.nodes = document.nodes.map((item) =>
      item.id === artboardId
        ? { ...item, background: options.background }
        : item
    );
  }
  return exportArtboardSvg(
    document,
    node.id,
    (font) => editor.fonts.loadFontForExport(font),
    options
  );
};

export const loadSvgDocument = async (
  editor,
  svgSource: string,
  options: ParseSvgDocumentOptions = {}
) => {
  const parsed = await parseSvgDocument(svgSource, options);
  editor.bakedVisualsByNodeId = parsed.bakedVisualsByNodeId;
  loadDocumentSnapshot(editor, parsed.snapshot);

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(editor.nodes.map((node) => node.id));
  }

  return {
    catalogState: editor.fontCatalogState,
    externalVisualEdits: parsed.externalVisualEdits,
    fontFiles: parsed.fontFiles,
    isPunchPressSvg: parsed.isPunchPressSvg,
    missingFonts: editor.getMissingFonts(),
    permissiveImportedCount: parsed.permissiveImportedCount,
    rehydratedFromSourceIds: parsed.rehydratedFromSourceIds,
    replacementFont: null,
  };
};

export const loadFolderWorkspace = async (
  editor,
  folder: OpenedFolderContents
) => {
  if (folder.fonts.length > 0) {
    editor.setProjectFonts(folder.fonts);
  }

  const result = await parseFolderWorkspace(folder);

  if (result.kind === "empty") {
    return {
      empty: true as const,
      folderName: result.folderName,
      tier: 3 as const,
    };
  }

  editor.bakedVisualsByNodeId = result.bakedVisualsByNodeId;
  loadDocumentSnapshot(editor, result.snapshot);

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(editor.nodes.map((node) => node.id));
  }

  return {
    catalogState: editor.fontCatalogState,
    empty: false as const,
    externalVisualEdits: result.externalVisualEdits,
    folderName: result.folderName,
    importedFileCount: result.importedFileCount,
    missingFonts: editor.getMissingFonts(),
    rehydratedFromSourceIds: result.rehydratedFromSourceIds,
    replacementFont: null,
    tier: result.tier,
  };
};

export const loadMultiFileCanvas = async (
  editor,
  input: OpenedMultiFileCanvas
) => {
  const result = await parseMultiFileCanvas(input);

  if (result.fonts.length > 0) {
    editor.setProjectFonts(result.fonts);
  }

  editor.bakedVisualsByNodeId = result.bakedVisualsByNodeId;
  loadDocumentSnapshot(editor, result.snapshot);

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(editor.nodes.map((node) => node.id));
  }

  return {
    catalogState: editor.fontCatalogState,
    externalVisualEdits: result.externalVisualEdits,
    importedFileCount: result.importedFileCount,
    missingFonts: editor.getMissingFonts(),
    rehydratedFromSourceIds: result.rehydratedFromSourceIds,
    replacementFont: null,
    title: result.title,
  };
};

export const loadDocument = (editor, contents) => {
  editor.bakedVisualsByNodeId = new Map();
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

export const createDocumentShadowRecoverySnapshotAsync = async (editor) => {
  const { snapshot } = await getDocumentAsync(editor);
  return createShadowRecoverySnapshot(snapshot);
};

// Every lane is replaced: a new document carries no comments, assets or
// metadata over from the last one.
export const newDocument = (editor) => {
  finishEditingIfNeeded(editor);
  editor.bakedVisualsByNodeId = new Map();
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
