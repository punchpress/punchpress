import type { Editor } from "@punchpress/engine";
import { getSaveFormatMimeType } from "./save-file-as";

const JPEG_QUALITY = 0.92;
const JPEG_FALLBACK_BACKGROUND = "#ffffff";

/**
 * The artboard a PNG or JPG covers: the selected artboard, else the
 * document's only artboard. Documents with several artboards and none
 * selected have no image target.
 */
export const getImageExportArtboard = (editor: Editor) => {
  const selected = editor.selectedNode;

  if (selected?.type === "artboard") {
    return selected;
  }

  const artboards = editor.nodes.filter((node) => node.type === "artboard");
  return artboards.length === 1 ? artboards[0] : null;
};

// JPG has no transparency, so a transparent artboard flattens onto white.
export const renderArtboardImage = async (
  editor: Editor,
  artboard,
  format: "jpg" | "png"
) => {
  const svg = await editor.exportSelectedArtboardSvg(artboard.id);

  if (!svg) {
    throw new Error("Could not render the artboard.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(artboard.width));
  canvas.height = Math.max(1, Math.round(artboard.height));
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not create an image canvas.");
  }

  if (format === "jpg") {
    context.fillStyle = artboard.background || JPEG_FALLBACK_BACKGROUND;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  await drawSvg(context, svg);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }

        reject(new Error(`Could not encode the artboard as ${format}.`));
      },
      getSaveFormatMimeType(format),
      JPEG_QUALITY
    );
  });
};

const drawSvg = async (context: CanvasRenderingContext2D, svg: string) => {
  const image = new Image();
  const objectUrl = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml" })
  );

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not render the artboard."));
      image.src = objectUrl;
    });

    context.drawImage(image, 0, 0);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};
