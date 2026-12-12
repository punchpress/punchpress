import {
  createSnapshotFromNodes,
  MissingDocumentFontsError,
  type NodeDocument,
  parsePunchFile,
  serializePunchFile,
} from "@punchpress/punch-schema";
import { withOutputMask } from "../appearance/masks/mask-surfaces";
import type { Editor } from "../editor";
import { toSerializableDocumentNodes } from "../nodes/vector/vector-document-conversion";
import { finishEditingIfNeeded } from "../tools/editing/editing-actions";
import { getDocumentAsync } from "./document-output";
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

export { getDocumentAsync } from "./document-output";

// Saves the current document as a standalone dual-layer editable SVG.
// Never throws MissingDocumentFontsError: unresolved text nodes keep their
// previously baked <path> subtree (or empty visuals) and all punch:* attrs.
export const saveDocumentSvgAsync = async (editor: Editor): Promise<string> => {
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
  editor: Editor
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
  editor: Editor,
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

export const exportDocument = async (editor: Editor) => {
  const missingFonts = editor.getMissingFonts();

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  return exportDesignDocument(await getDocumentAsync(editor), (font) =>
    editor.fonts.loadFontForExport(font)
  );
};

export const exportSelectedArtboardSvg = async (
  editor: Editor,
  artboardId: string | null = editor.selectedNodeId,
  options: { metadata?: boolean; background?: string | null } = {}
) => {
  if (!artboardId) {
    return null;
  }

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
      item.id === artboardId && item.type === "artboard"
        ? { ...item, background: options.background ?? null }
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
  editor: Editor,
  svgSource: string,
  options: ParseSvgDocumentOptions = {}
) => {
  const parsed = await parseSvgDocument(svgSource, options);
  editor.bakedVisualsByNodeId = parsed.bakedVisualsByNodeId;
  loadDocumentSnapshot(editor, parsed.snapshot);

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(
      (editor.nodes as NodeDocument[]).map((node) => node.id)
    );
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
  editor: Editor,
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
    editor.scheduleViewportFocus(
      (editor.nodes as NodeDocument[]).map((node) => node.id)
    );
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
  editor: Editor,
  input: OpenedMultiFileCanvas
) => {
  const result = await parseMultiFileCanvas(input);

  if (result.fonts.length > 0) {
    editor.setProjectFonts(result.fonts);
  }

  editor.bakedVisualsByNodeId = result.bakedVisualsByNodeId;
  loadDocumentSnapshot(editor, result.snapshot);

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(
      (editor.nodes as NodeDocument[]).map((node) => node.id)
    );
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

export const loadDocument = (editor: Editor, contents: string) => {
  editor.bakedVisualsByNodeId = new Map();
  loadDocumentSnapshot(editor, parsePunchFile(contents));

  if (typeof window !== "undefined") {
    editor.scheduleViewportFocus(
      (editor.nodes as NodeDocument[]).map((node) => node.id)
    );
  }

  return {
    catalogState: editor.fontCatalogState,
    missingFonts: editor.getMissingFonts(),
    replacementFont: null,
  };
};

export const createDocumentShadowRecoverySnapshotAsync = async (
  editor: Editor
) => {
  const { snapshot } = await getDocumentAsync(editor);
  return createShadowRecoverySnapshot(snapshot);
};

// Every lane is replaced: a new document carries no comments, assets or
// metadata over from the last one.
export const newDocument = (editor: Editor) => {
  finishEditingIfNeeded(editor);
  editor.bakedVisualsByNodeId = new Map();
  loadDocumentSnapshot(editor, createSnapshotFromNodes([]));
};

export const serializeDocument = (editor: Editor) => {
  return serializePunchFile(
    getSnapshotWithNodes(
      editor,
      toSerializableDocumentNodes(
        (editor.nodes as NodeDocument[]).map((node) =>
          withOutputMask(editor, node)
        )
      )
    )
  );
};

export const serializeDocumentAsync = async (editor: Editor) =>
  (await getDocumentAsync(editor)).contents;
