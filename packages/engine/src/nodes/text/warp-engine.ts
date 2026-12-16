import type { TextNodeDocument } from "@punchpress/punch-schema";
import { getPaintExtent } from "../../appearance";
import { format } from "../../math";
import type { OpenTypeFont } from "../fonts/opentype-types";
import type { Bounds, PathContour } from "../primitives/geometry-types";
import {
  contoursToPath,
  getBounds,
  mapContours,
  translateContours,
} from "../primitives/path-geometry";
import {
  buildWordBridgeContours,
  createTextHitRegions,
  getBoundsContours,
  getCircleBridgePointMapper,
} from "./text-hit-regions";
import {
  buildCircleTextGeometry,
  getArchGuide,
  getSlantGuide,
  getWaveGuide,
} from "./text-path";
import type {
  ArchTextNode,
  CircleTextNode,
  SlantTextNode,
  TextGeometryPath,
  TextGlyphLayout,
  WaveTextNode,
} from "./text-types";
import { estimateBounds, inflateBounds, layoutGlyphs } from "./warp-layout";
import {
  applyArchWarp,
  applySlantWarp,
  applyWaveWarp,
} from "./warp-transforms";

export { applyArchWarp, applySlantWarp, applyWaveWarp };

const getStrokeInflatedBounds = (
  node: TextNodeDocument,
  bbox: Bounds,
  inflateForStroke = true
): Bounds => {
  if (!inflateForStroke) {
    return bbox;
  }

  const strokeInset = getPaintExtent(node).outsideReach;
  return strokeInset === 0 ? bbox : inflateBounds(bbox, strokeInset);
};

const getMergedGlyphContours = (layout: TextGlyphLayout): PathContour[] => {
  const contours: PathContour[] = [];

  for (const glyph of layout.glyphs) {
    contours.push(
      ...translateContours(glyph.contours, glyph.baseX, glyph.baseY)
    );
  }

  return contours;
};

const buildFallbackGeometry = (
  node: TextNodeDocument,
  inflateForStroke = true
) => {
  const bbox = getStrokeInflatedBounds(
    node,
    estimateBounds(node),
    inflateForStroke
  );

  return {
    hitRegions: createTextHitRegions(node, getBoundsContours(bbox)),
    paths: [] as TextGeometryPath[],
    bbox,
    guide: null,
    ready: false,
    selectionBounds: null,
  };
};

const buildWarpedContourGeometry = <G>(
  layout: TextGlyphLayout,
  node: TextNodeDocument,
  warpContours: (contours: PathContour[]) => PathContour[],
  buildGuide: (flatBounds: Bounds, warpedBounds: Bounds) => G,
  inflateForStroke = true
) => {
  const mergedContours = getMergedGlyphContours(layout);
  const bridgeContours = buildWordBridgeContours(layout, node);
  const flatBounds = getBounds(mergedContours);
  const warpedContours = warpContours(mergedContours);
  const warpedBridgeContours = warpContours(bridgeContours);
  const warpedBounds = getBounds(warpedContours);

  return {
    guide: buildGuide(flatBounds, warpedBounds),
    hitRegions: createTextHitRegions(
      node,
      warpedContours,
      warpedBridgeContours
    ),
    paths: [
      {
        bounds: warpedBounds,
        d: contoursToPath(warpedContours),
        key: "shape-0",
      },
    ],
    bbox: getStrokeInflatedBounds(node, warpedBounds, inflateForStroke),
    paintBox: warpedBounds,
    ready: true,
    selectionBounds: null,
  };
};

const buildCircleGeometry = (
  layout: TextGlyphLayout,
  node: CircleTextNode,
  inflateForStroke = true
) => {
  const geometry = buildCircleTextGeometry(layout, node);
  const bridgeContours = mapContours(
    buildWordBridgeContours(layout, node),
    getCircleBridgePointMapper(layout, node)
  );

  return {
    guide: geometry.guide,
    hitRegions: createTextHitRegions(node, geometry.contours, bridgeContours),
    paths: geometry.paths,
    bbox: getStrokeInflatedBounds(node, geometry.bbox, inflateForStroke),
    paintBox: geometry.bbox,
    ready: true,
    selectionBounds: getStrokeInflatedBounds(
      node,
      geometry.selectionBounds,
      inflateForStroke
    ),
  };
};

const buildFlatGeometry = (
  layout: TextGlyphLayout,
  node: TextNodeDocument,
  inflateForStroke = true
) => {
  const paths: TextGeometryPath[] = [];
  const mergedContours = getMergedGlyphContours(layout);
  const bridgeContours = buildWordBridgeContours(layout, node);

  for (const [index, glyph] of layout.glyphs.entries()) {
    const x = Number(format(glyph.baseX));
    const y = Number(format(glyph.baseY));

    paths.push({
      bounds: glyph.bounds ?? null,
      key: `glyph-${index}`,
      d: glyph.path,
      layoutMatrix: { a: 1, b: 0, c: 0, d: 1, e: x, f: y },
      transform: `translate(${format(glyph.baseX)} ${format(glyph.baseY)})`,
    });
  }

  const paintBox = getBounds(mergedContours);

  return {
    guide: null,
    hitRegions: createTextHitRegions(node, mergedContours, bridgeContours),
    paths,
    bbox: getStrokeInflatedBounds(node, paintBox, inflateForStroke),
    paintBox,
    ready: true,
    selectionBounds: null,
  };
};

const EMPTY_TEXT_BOUNDS: Bounds = {
  height: 40,
  maxX: 20,
  maxY: 20,
  minX: -20,
  minY: -20,
  width: 40,
};

export const buildNodeGeometry = (
  node: TextNodeDocument,
  font: OpenTypeFont,
  inflateForStroke = true
) => {
  try {
    const layout = layoutGlyphs(node, font);

    if (layout.glyphs.length === 0) {
      const bbox = getStrokeInflatedBounds(
        node,
        EMPTY_TEXT_BOUNDS,
        inflateForStroke
      );

      return {
        hitRegions: createTextHitRegions(node, getBoundsContours(bbox)),
        paths: [] as TextGeometryPath[],
        bbox,
        guide: null,
        ready: true,
        selectionBounds: null,
      };
    }

    if (node.warp.kind === "arch") {
      const archNode = node as ArchTextNode;

      return buildWarpedContourGeometry(
        layout,
        archNode,
        (contours) => applyArchWarp(contours, archNode.warp.bend),
        (flat, warped) => getArchGuide(flat, archNode.warp.bend, warped),
        inflateForStroke
      );
    }

    if (node.warp.kind === "wave") {
      const waveNode = node as WaveTextNode;

      return buildWarpedContourGeometry(
        layout,
        waveNode,
        (contours) =>
          applyWaveWarp(
            contours,
            waveNode.warp.amplitude,
            waveNode.warp.cycles
          ),
        (flat, warped) =>
          getWaveGuide(
            flat,
            waveNode.warp.amplitude,
            waveNode.warp.cycles,
            warped
          ),
        inflateForStroke
      );
    }

    if (node.warp.kind === "circle") {
      return buildCircleGeometry(
        layout,
        node as CircleTextNode,
        inflateForStroke
      );
    }

    if (node.warp.kind === "slant") {
      const slantNode = node as SlantTextNode;

      return buildWarpedContourGeometry(
        layout,
        slantNode,
        (contours) => applySlantWarp(contours, slantNode.warp.rise),
        (flat, warped) => getSlantGuide(flat, slantNode.warp.rise, warped),
        inflateForStroke
      );
    }

    return buildFlatGeometry(layout, node, inflateForStroke);
  } catch {
    return buildFallbackGeometry(node, inflateForStroke);
  }
};
