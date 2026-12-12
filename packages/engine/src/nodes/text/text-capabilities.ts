import type {
  LocalFontDescriptor,
  LocalFontOption,
  TextNodeDocument,
} from "@punchpress/punch-schema";
import {
  getPaintHitStyle,
  getPaintSignature,
} from "../../appearance/paint-extent";
import type { Bounds } from "../../primitives/geometry-types";
import {
  createPaintedHitRegion,
  withNodeGeometryBehavior,
} from "../../primitives/node-geometry";
import type {
  NodeCapabilities,
  NodeFrameOptions,
  NodeRenderGeometry,
} from "../node-capabilities-types";
import { toTransformedWorldFrame, toWorldFrame } from "../node-frame-utils";
import { createDefaultNode } from "./model";
import {
  getArchGuide,
  getCircleGuide,
  getSlantGuide,
  getWaveGuide,
} from "./text-path";
import { getEstimatedPlacementBounds } from "./text-placement";
import { buildNodeGeometry as buildWarpTextGeometry } from "./warp-engine";
import { estimateBounds } from "./warp-layout";

const getTextNodeRenderBounds = (
  node: TextNodeDocument,
  geometry: NodeRenderGeometry | null | undefined
) => {
  return geometry?.bbox || estimateBounds(node);
};

const getFallbackTextGuide = (node: TextNodeDocument, bbox: Bounds) => {
  if (node.warp.kind === "arch") {
    return getArchGuide(bbox, node.warp.bend, bbox);
  }

  if (node.warp.kind === "circle") {
    return getCircleGuide(node.warp);
  }

  if (node.warp.kind === "wave") {
    return getWaveGuide(bbox, node.warp.amplitude, node.warp.cycles, bbox);
  }

  if (node.warp.kind === "slant") {
    return getSlantGuide(bbox, node.warp.rise, bbox);
  }

  return null;
};

const getTextNodeSelectionBounds = (
  node: TextNodeDocument,
  geometry: NodeRenderGeometry | null | undefined,
  { useGuideBounds = false, useSelectionBounds = false }: NodeFrameOptions = {}
) => {
  if (useGuideBounds && geometry?.guide?.bounds) {
    return geometry.guide.bounds;
  }

  if (useSelectionBounds) {
    return geometry?.selectionBounds || geometry?.bbox || estimateBounds(node);
  }

  return geometry?.bbox || estimateBounds(node);
};

const getTextFallbackHitRegions = (node: TextNodeDocument, bbox: Bounds) => {
  return [
    createPaintedHitRegion({
      contours: [
        {
          closed: true,
          segments: [
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: bbox.minX, y: bbox.minY },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: bbox.maxX, y: bbox.minY },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: bbox.maxX, y: bbox.maxY },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: bbox.minX, y: bbox.maxY },
              pointType: "corner",
            },
          ],
        },
      ],
      ...getPaintHitStyle(node),
    }),
  ];
};

export const textNodeCapabilities: NodeCapabilities<TextNodeDocument> & {
  createDefaultNode: typeof createDefaultNode;
} = {
  buildGeometry: (node, font) => {
    if (!font) {
      const bbox = getEstimatedPlacementBounds(node);

      return withNodeGeometryBehavior({
        bbox,
        guide: getFallbackTextGuide(node, bbox),
        hitRegions: getTextFallbackHitRegions(node, bbox),
        id: node.id,
        paths: [],
        ready: false,
        selectionBounds: null,
      });
    }

    const geometry = buildWarpTextGeometry(node, font);

    return withNodeGeometryBehavior({
      bbox: geometry.bbox,
      guide: geometry.guide || null,
      hitRegions: geometry.hitRegions || [],
      id: node.id,
      paintBox: ("paintBox" in geometry ? geometry.paintBox : null) ?? null,
      paths: geometry.paths,
      ready: geometry.ready,
      selectionBounds: geometry.selectionBounds || null,
    });
  },

  createDefaultNode: (
    font?: Partial<LocalFontDescriptor> | LocalFontOption | null
  ) => {
    return createDefaultNode(font);
  },

  getFrameFromGeometry: (node, geometry, surface, options = {}) => {
    switch (surface) {
      case "render":
        return toWorldFrame(node, getTextNodeRenderBounds(node, geometry));
      case "selection":
      case "transform":
        return toTransformedWorldFrame(
          node,
          getTextNodeSelectionBounds(node, geometry, options)
        );
      default:
        return null;
    }
  },

  getFrame: (editor, nodeId, node, surface, options = {}) => {
    const geometry = editor.getNodeGeometry(nodeId);

    return textNodeCapabilities.getFrameFromGeometry(
      node,
      geometry,
      surface,
      options
    );
  },

  getGeometrySignature: (node, fontRevision) => {
    return JSON.stringify({
      characterStyles: node.characterStyles,
      fontRevision,
      font: node.font,
      fontSize: node.fontSize,
      paint: getPaintSignature(node),
      text: node.text,
      tracking: node.tracking,
      warp: node.warp,
    });
  },

  getLocalBounds: (editor, nodeId, node, surface, options = {}) => {
    const geometry = editor.getNodeGeometry(nodeId);

    switch (surface) {
      case "render":
        return getTextNodeRenderBounds(node, geometry);
      case "selection":
      case "transform":
        return getTextNodeSelectionBounds(node, geometry, options);
      default:
        return null;
    }
  },

  getSurfaceGeometry: (editor, nodeId) => {
    return editor.getNodeGeometry(nodeId);
  },

  getHitBounds: (editor, nodeId, node) => {
    const geometry = editor.getNodeGeometry(nodeId);

    return geometry?.selectionBounds || geometry?.bbox || estimateBounds(node);
  },

  getEditCapabilities: (editor, nodeId) => {
    const geometry = editor.getNodeGeometry(nodeId);
    const guide = geometry?.guide || null;

    return {
      canEditPath: Boolean(guide),
      canEditText: true,
      guide,
      hasExpandedHitBounds: Boolean(geometry?.selectionBounds),
      pathEditingOverlayMode: "keep-transform",
      requiresPathEditing: guide?.kind === "circle",
    };
  },

  getSourceKind: () => "text",

  getResizeMode: () => "scale",

  getRotateMode: () => "self",

  canPersistPathEditing: (node) => {
    return node?.warp?.kind === "circle";
  },

  getEditablePathSession: () => null,

  type: "text",
};
