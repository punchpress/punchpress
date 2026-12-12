import type { Editor } from "@punchpress/engine";
import { addPngMetadata } from "@punchpress/render/png-metadata";
import { rasterizeSvg } from "@punchpress/render/rasterize-svg";

interface ExportableArtboard {
  background?: string | null;
  height: number;
  id: string;
  name?: string;
  type: "artboard";
  width: number;
}

const JPEG_QUALITY = 0.92;
const JPEG_FALLBACK_BACKGROUND = "#ffffff";

export const getImageExportArtboard = (
  editor: Editor
): ExportableArtboard | null => {
  const selected = editor.selectedNode;

  if (selected?.type === "artboard") {
    return selected;
  }

  const artboards = editor.nodes.filter(
    (node: { type: string }): node is ExportableArtboard =>
      node.type === "artboard"
  );
  return artboards.length === 1 ? artboards[0] : null;
};

export const renderArtboardImage = async (
  editor: Editor,
  artboard: ExportableArtboard | null,
  format: "jpg" | "png"
) => {
  if (!artboard) {
    throw new Error("Could not render the artboard.");
  }

  const svg = await editor.exportSelectedArtboardSvg(artboard.id, {
    metadata: false,
  });

  if (!svg) {
    throw new Error("Could not render the artboard.");
  }

  const blob = await rasterizeSvg({
    fill:
      format === "jpg" ? artboard.background || JPEG_FALLBACK_BACKGROUND : null,
    height: Math.max(1, Math.round(artboard.height)),
    mimeType: format === "jpg" ? "image/jpeg" : "image/png",
    quality: JPEG_QUALITY,
    svg,
    width: Math.max(1, Math.round(artboard.width)),
  });

  if (format === "jpg") {
    return blob;
  }

  const png = addPngMetadata(new Uint8Array(await blob.arrayBuffer()), 72);
  return new Blob([png], { type: "image/png" });
};
