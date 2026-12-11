import {
  type Editor,
  insertComponentNodes,
  recipeToComponentNodes,
} from "@punchpress/engine";
import {
  PUNCH_SVG_EXTENSION,
  PUNCH_SVG_MIME_TYPE,
} from "@punchpress/punch-schema";
import { showEditorToast } from "@/components/ui/editor-toasts";
import { importImageFile, isSupportedImageFile } from "@/platform/image-import";
import {
  type SvgEmbeddedImportResult,
  tryParseEmbeddedDocument,
} from "@/platform/svg-embedded-import";
import { showSvgImportToast } from "@/platform/svg-import-toast";

interface CanvasFileDrop {
  editor: Editor;
  file: File;
  targetCenter: { x: number; y: number };
}

const isSvgFile = (file: File) => {
  return (
    file.type === PUNCH_SVG_MIME_TYPE ||
    file.name.toLowerCase().endsWith(PUNCH_SVG_EXTENSION)
  );
};

// A recipe SVG drops in as a frameless group at the drop point rather than
// opening as a new tab (see svg-embedded-import.ts).
const insertRecipeAsGroup = (
  { editor, file, targetCenter }: CanvasFileDrop,
  embedded: Extract<SvgEmbeddedImportResult, { kind: "document" }>
) => {
  const { nodes, skippedImageCount } = recipeToComponentNodes(
    embedded.document,
    { targetCenter }
  );

  if (nodes.length === 0) {
    throw new Error(`No importable content found in ${file.name}.`);
  }

  insertComponentNodes(editor, nodes, { targetCenter });
  showEditorToast(editor, {
    message:
      skippedImageCount > 0
        ? `Added ${file.name} to canvas (skipped ${skippedImageCount} image${
            skippedImageCount === 1 ? "" : "s"
          } without image data)`
        : `Added ${file.name} to canvas`,
    type: "success",
  });
};

const importSvgFile = async (drop: CanvasFileDrop) => {
  const text = await drop.file.text();
  const embedded = await tryParseEmbeddedDocument(text);

  if (embedded.kind === "document") {
    insertRecipeAsGroup(drop, embedded);
    return;
  }

  if (embedded.kind === "error") {
    throw embedded.error;
  }

  const result = await drop.editor.putExternalContent({
    point: drop.targetCenter,
    text,
    type: "svg-text",
  });
  showSvgImportToast(drop.editor, drop.file.name, result);
};

const importRasterFile = async ({
  editor,
  file,
  targetCenter,
}: CanvasFileDrop) => {
  const node = await importImageFile({ file, targetCenter });
  const shouldFocusImportedImage = editor.nodes.every(
    (existing) => existing.type === "empty"
  );

  editor.insertNodes([node], { at: targetCenter });

  if (shouldFocusImportedImage) {
    editor.scheduleViewportFocus([node.id]);
  }

  showEditorToast(editor, {
    message: `Imported ${file.name}`,
    type: "success",
  });
};

export const CANVAS_DROP_SUPPORTED_FILE_LABEL = "SVG, PNG, or JPG";

const CANVAS_FILE_DROP_IMPORTERS = [
  { canImport: isSvgFile, importFile: importSvgFile, label: "SVG" },
  {
    canImport: isSupportedImageFile,
    importFile: importRasterFile,
    label: "image",
  },
];

export const getCanvasFileDropImport = (files: File[]) => {
  for (const importer of CANVAS_FILE_DROP_IMPORTERS) {
    const file = files.find(importer.canImport);

    if (file) {
      return { file, importer };
    }
  }

  return null;
};
