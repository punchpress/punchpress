import type { NodeDocument } from "@punchpress/punch-schema";
import { buildAppearanceElements } from "../../appearance/appearance-elements";
import { buildAppearanceObjects } from "../../appearance/appearance-render-plan";
import {
  createPaintIdAllocator,
  serializeSvgElements,
} from "../../appearance/appearance-svg";
import type { Bounds } from "../../appearance/appearance-types";
import { getLeafEffectInk } from "../../appearance/effects/effect-ink";
import type { NodeRenderGeometry } from "../node-capabilities-types";
import { format } from "../primitives/math";

export interface SvgContent {
  bounds: Bounds;
  kind: "svg";
  markup: string;
}

interface CachedSvg {
  content: SvgContent;
  // The paint nodes the markup read (a vector container's child paths), so a
  // child color edit rebuilds it even though geometry and owner are unchanged.
  reads: [string, unknown][];
}

const svgByGeometry = new WeakMap<object, WeakMap<object, CachedSvg>>();

// Leaf artwork as a standalone SVG document. Appearance only: masks,
// shadows, and opacity composite on the canvas.
export const getSvgContent = (
  paintNode: NodeDocument,
  geometry: NodeRenderGeometry,
  getPaintNode: (id: string) => unknown
): SvgContent => {
  let byNode = svgByGeometry.get(geometry);
  const cached = byNode?.get(paintNode);

  if (cached?.reads.every(([id, read]) => getPaintNode(id) === read)) {
    return cached.content;
  }

  const reads: [string, unknown][] = [];
  const recordPaintNode = (id: string) => {
    const read = getPaintNode(id);
    reads.push([id, read]);
    return read;
  };
  const ink = getLeafEffectInk(paintNode, geometry) ?? geometry.bbox;
  const bounds = padBounds(ink, 1);
  const body = serializeSvgElements(
    buildAppearanceElements(
      buildAppearanceObjects(paintNode, geometry, recordPaintNode),
      createPaintIdAllocator()
    )
  );
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${format(bounds.width)}" height="${format(bounds.height)}" viewBox="${format(bounds.minX)} ${format(bounds.minY)} ${format(bounds.width)} ${format(bounds.height)}">${body}</svg>`;
  const content: SvgContent = { bounds, kind: "svg", markup };

  if (!byNode) {
    byNode = new WeakMap();
    svgByGeometry.set(geometry, byNode);
  }

  byNode.set(paintNode, { content, reads });
  return content;
};

const padBounds = (bounds: Bounds, pad: number): Bounds => {
  const minX = Math.floor(bounds.minX) - pad;
  const minY = Math.floor(bounds.minY) - pad;
  const maxX = Math.ceil(bounds.maxX) + pad;
  const maxY = Math.ceil(bounds.maxY) + pad;

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};
