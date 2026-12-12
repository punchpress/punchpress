import { exportArtboardSvg, exportRegionSvg } from "@punchpress/engine";
import { assertFontFaces, createExportFontLoader } from "./export-fonts";
import { readDocument } from "./read-document";
import { RenderTargetError } from "./render-errors";
import type { RenderRequest } from "./render-request";
import { isNodeInTarget, resolveRenderTarget } from "./render-target";

// Document → SVG with the engine's own export. No browser: text is already
// outlined glyph paths and rasters are inline data URLs.
export const renderSvg = async (
  request: Pick<RenderRequest, "document" | "fontFaces" | "target">,
  options: { metadata: boolean }
) => {
  const document = await readDocument(request.document);
  const fontFaces = request.fontFaces ?? [];
  const loadFont = createExportFontLoader(fontFaces);
  const target = await resolveRenderTarget(document, request.target, loadFont);

  assertFontFaces(
    document.nodes.filter(
      (node) => node.type === "text" && isNodeInTarget(document, target, node)
    ),
    fontFaces
  );

  const svg =
    target.kind === "frame"
      ? await exportArtboardSvg(document, target.frame.id, loadFont, {
          metadata: options.metadata,
          region: target.region,
        })
      : await exportRegionSvg(document, target.region, loadFont, options);

  if (svg === null) {
    throw new RenderTargetError("Could not export target to SVG.");
  }

  return {
    height: target.region.height,
    kind: target.kind,
    svg,
    width: target.region.width,
  };
};
