import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import { importImageFile } from "@/platform/image-import";
import { getDocumentBaseName } from "@/platform/web-document-files";

const IMAGE_EXTENSION_PATTERN = /\.(png|jpe?g)$/i;

export interface OpenedImage {
  contents: ArrayBuffer | Blob;
  fileName: string;
  kind: "image";
  mimeType?: string;
}

/**
 * Decodes an opened PNG or JPG and returns an editor whose document is that
 * image inside a matching transparent artboard. The tab it lands in is
 * untitled: saving writes a new `.punch`, never over the source image.
 */
export const createImageDocumentEditor = async (openedImage: OpenedImage) => {
  const file =
    openedImage.contents instanceof File
      ? openedImage.contents
      : new File([openedImage.contents], openedImage.fileName, {
          type: openedImage.mimeType || "",
        });
  const baseName = getDocumentBaseName(
    openedImage.fileName.replace(IMAGE_EXTENSION_PATTERN, "")
  );
  const imageNode = await importImageFile({
    file,
    targetCenter: { x: 0, y: 0 },
  });
  const editor = createConfiguredEditor();

  editor.openImage(imageNode, { name: baseName });

  return { baseName, editor };
};
