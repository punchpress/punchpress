import type { Editor } from "@punchpress/engine";
import { addJpegMetadata } from "@punchpress/render/jpeg-metadata";
import { addPngMetadata } from "@punchpress/render/png-metadata";
import {
  rasterizeSvg,
  type RasterizeSvgOptions,
} from "@punchpress/render/rasterize-svg";

interface ExportableArtboard {
  background?: string | null;
  height: number;
  id: string;
  name?: string;
  type: "artboard";
  width: number;
}

interface ImageEncodingOptions extends Pick<
  RasterizeSvgOptions,
  "colorSpace" | "resampling"
> {
  dpi?: number;
  quality?: number;
}

const JPEG_QUALITY = 92;
const JPEG_FALLBACK_BACKGROUND = "#ffffff";

export const getImageExportArtboard = (
  editor: Editor
): ExportableArtboard | null => {
  const selected = editor.selection.node;

  if (selected?.type === "artboard") {
    return selected;
  }

  const artboards = editor.nodes.all.filter((node) => node.type === "artboard");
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

  const svg = await editor.document.exportSelectedArtboardSvg(artboard.id, {
    metadata: false,
  });

  if (!svg) {
    throw new Error("Could not render the artboard.");
  }

  return encodeImage(svg, format, artboard);
};

export const encodeImage = async (
  svg: string,
  format: "png" | "jpg",
  artboard: { width: number; height: number; background?: string | null },
  options: ImageEncodingOptions = {}
) => {
  const { colorSpace, dpi, quality = JPEG_QUALITY, resampling } = options;
  if (format === "jpg" && !(quality >= 1 && quality <= 100)) {
    throw new RangeError("JPEG quality must be between 1 and 100.");
  }

  const blob = await rasterizeSvg({
    colorSpace,
    fill:
      format === "jpg" ? artboard.background || JPEG_FALLBACK_BACKGROUND : null,
    height: Math.max(1, Math.round(artboard.height)),
    mimeType: format === "jpg" ? "image/jpeg" : "image/png",
    quality: quality / 100,
    resampling,
    svg,
    width: Math.max(1, Math.round(artboard.width)),
  });

  if (format === "jpg" && dpi === undefined && colorSpace !== "display-p3") {
    return blob;
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const image =
    format === "jpg"
      ? addJpegMetadata(bytes, { colorSpace, dpi })
      : addPngMetadata(bytes, dpi ?? 72, colorSpace);
  return new Blob([image], { type: blob.type });
};
