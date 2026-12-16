import {
  createSnapshotFromNodes,
  MissingDocumentFontsError,
  type NodeDocument,
  parsePunchFile,
  serializePunchFile,
} from "@punchpress/punch-schema";
import { withOutputMask } from "../appearance";
import type { Editor } from "../editor";
import { getSubtreeNodeIds, toSerializableDocumentNodes } from "../nodes";
import {
  getDocumentAsync,
  getExportDocumentAsync,
  getOutputNodes,
} from "./document-output";
import {
  exportArtboardSvg,
  exportDesignDocument,
  saveDesignDocumentSvg,
} from "./export";
import { createEditorGeometryCacheReader } from "./export-geometry";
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

export const saveDocumentSvgAsync = async (editor: Editor): Promise<string> => {
  const doc = await getExportDocumentAsync(editor);

  return saveDesignDocumentSvg(
    doc,
    (font) => editor.fonts.loadFontForExport(font),
    {
      fallbackVisuals: editor.bakedVisualsByNodeId,
      getCachedGeometry: createEditorGeometryCacheReader(editor),
    }
  );
};

export const buildFolderWorkspaceAsync = async (
  editor: Editor,
  options: { skipFrameIds?: ReadonlySet<string> } = {}
): Promise<FolderWorkspaceBundle> => {
  const doc = await getExportDocumentAsync(editor);

  return buildFolderWorkspaceBundle({
    commentRecords: doc.commentRecords,
    fallbackVisuals: editor.bakedVisualsByNodeId,
    getCachedGeometry: createEditorGeometryCacheReader(editor),
    loadFont: (font) => editor.fonts.loadFontForExport(font),
    nodes: doc.nodes,
    readFontBytes: (font) => editor.fonts.readFontBytes(font),
    skipFrameIds: options.skipFrameIds,
  });
};

export const buildFrameExportBundleAsync = async (
  editor: Editor,
  frameIds: readonly string[],
  options: { includeSvg?: boolean } = {}
): Promise<FrameExportBundle> => {
  const doc = await getExportDocumentAsync(editor);

  return buildFrameExportBundle({
    fallbackVisuals: editor.bakedVisualsByNodeId,
    frameIds,
    getCachedGeometry: createEditorGeometryCacheReader(editor),
    includeSvg: options.includeSvg ?? true,
    loadFont: (font) => editor.fonts.loadFontForExport(font),
    nodes: doc.nodes,
    readFontBytes: (font) => editor.fonts.readFontBytes(font),
  });
};

export const exportDocument = async (editor: Editor) => {
  const missingFonts = editor.nodes.fonts.getMissing();

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  return exportDesignDocument(
    await getExportDocumentAsync(editor),
    (font) => editor.fonts.loadFontForExport(font),
    {
      getCachedGeometry: createEditorGeometryCacheReader(editor),
    }
  );
};

export const exportSelectedArtboardSvg = async (
  editor: Editor,
  artboardId: string | null = editor.selection.id,
  options: { metadata?: boolean; background?: string | null } = {}
) => {
  if (!artboardId) {
    return null;
  }

  const node = editor.nodes.get(artboardId);

  if (node?.type !== "artboard") {
    return null;
  }

  const missingFonts = editor.nodes.fonts.getMissing();

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  if (editor.tools.textEditing.nodeId) {
    editor.tools.textEditing.finalize();
  }

  await editor.rasterCheckpoints.flush();
  const subtreeIds = new Set(getSubtreeNodeIds(editor.nodes.all, node.id));
  const rawNodes = await getOutputNodes(editor, subtreeIds, {
    skipHiddenAssets: options.metadata === false,
  });
  const nodes =
    options.background === undefined
      ? rawNodes
      : rawNodes.map((item) =>
          item.id === artboardId && item.type === "artboard"
            ? { ...item, background: options.background ?? null }
            : item
        );

  return exportArtboardSvg(
    { contents: "", nodes },
    node.id,
    (font) => editor.fonts.loadFontForExport(font),
    {
      ...options,
      getCachedGeometry: createEditorGeometryCacheReader(editor),
    }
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
  editor.viewport.fitDocument();

  return {
    catalogState: editor.nodes.fonts.catalogState,
    externalVisualEdits: parsed.externalVisualEdits,
    fontFiles: parsed.fontFiles,
    isPunchPressSvg: parsed.isPunchPressSvg,
    missingFonts: editor.nodes.fonts.getMissing(),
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
    editor.nodes.fonts.setProject(folder.fonts);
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
  editor.viewport.fitDocument();

  return {
    catalogState: editor.nodes.fonts.catalogState,
    empty: false as const,
    externalVisualEdits: result.externalVisualEdits,
    folderName: result.folderName,
    importedFileCount: result.importedFileCount,
    missingFonts: editor.nodes.fonts.getMissing(),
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
    editor.nodes.fonts.setProject(result.fonts);
  }

  editor.bakedVisualsByNodeId = result.bakedVisualsByNodeId;
  loadDocumentSnapshot(editor, result.snapshot);
  editor.viewport.fitDocument();

  return {
    catalogState: editor.nodes.fonts.catalogState,
    externalVisualEdits: result.externalVisualEdits,
    importedFileCount: result.importedFileCount,
    missingFonts: editor.nodes.fonts.getMissing(),
    rehydratedFromSourceIds: result.rehydratedFromSourceIds,
    replacementFont: null,
    title: result.title,
  };
};

export const loadDocument = (editor: Editor, contents: string) => {
  editor.bakedVisualsByNodeId = new Map();
  loadDocumentSnapshot(editor, parsePunchFile(contents));
  editor.viewport.fitDocument();

  return {
    catalogState: editor.nodes.fonts.catalogState,
    missingFonts: editor.nodes.fonts.getMissing(),
    replacementFont: null,
  };
};

export const createDocumentShadowRecoverySnapshotAsync = async (
  editor: Editor
) => {
  const { snapshot } = await getExportDocumentAsync(editor);
  return createShadowRecoverySnapshot(snapshot);
};

export const newDocument = (editor: Editor) => {
  editor.tools.textEditing.finishIfNeeded();
  editor.bakedVisualsByNodeId = new Map();
  editor.viewport.cancelPendingFocus();
  loadDocumentSnapshot(editor, createSnapshotFromNodes([]));
};

export const serializeDocument = (editor: Editor) => {
  return serializePunchFile(
    getSnapshotWithNodes(
      editor,
      toSerializableDocumentNodes(
        (editor.nodes.all as NodeDocument[]).map((node) =>
          withOutputMask(editor, node)
        )
      )
    )
  );
};

export const serializeDocumentAsync = async (editor: Editor) =>
  (await getDocumentAsync(editor)).contents;
