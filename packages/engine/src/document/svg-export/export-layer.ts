import type {
  ArtboardNodeDocument,
  GroupNodeDocument,
  NodeDocument,
} from "@punchpress/punch-schema";
import {
  buildAppearanceElements,
  type SvgElement,
} from "../../appearance/appearance-elements";
import { buildAppearanceObjects } from "../../appearance/appearance-render-plan";
import type { Bounds } from "../../appearance/appearance-types";
import {
  type EffectPresentation,
  getEffectPresentation,
} from "../../appearance/effects/effect-filter";
import { getLeafEffectInk } from "../../appearance/effects/effect-ink";
import { getNodeEffects } from "../../appearance/effects/effect-model";
import { getLeafEffectPresentation } from "../../appearance/effects/effect-owner";
import { wrapMaskElements } from "../../appearance/masks/mask-elements";
import {
  getMaskPlan,
  type Matrix,
  type PixelMaskPlan,
  type VectorMaskPlan,
} from "../../appearance/masks/mask-plan";
import { format } from "../../nodes/primitives/math";
import { unionBounds } from "../../nodes/render-tree/output-ink";
import { getNodeX, getNodeY } from "../../nodes/text/model";
import {
  getNodeLocalMatrix,
  IDENTITY_MATRIX,
  invertMatrix,
  multiplyMatrix,
} from "../../selection/transform/node-transform-matrix";
import type { ExportContext } from "./export-context";
import {
  getImageElement,
  getLeafFrame,
  shiftBounds,
} from "./export-layer-helpers";

export { getImageElement } from "./export-layer-helpers";

// What one node paints, before compositing: its masked content, the
// transform that places that content in export space, and the effects and
// opacity that composite it. Effects are in the content's coordinates.
export interface ExportLayer {
  content: SvgElement[];
  effects: EffectPresentation | null;
  frame: string | null;
  key: string;
  opacity: number;
}

export const getExportLayer = (
  node: NodeDocument,
  context: ExportContext
): ExportLayer | null => {
  if (node.type === "group" || node.type === "artboard") {
    return getContainerLayer(node, context);
  }

  if (node.type === "empty") {
    return null;
  }

  const geometry = context.geometryById.get(node.id);

  if (!geometry || (node.type !== "image" && geometry.paths.length === 0)) {
    return null;
  }

  const content =
    node.type === "image"
      ? [getImageElement(node, context)]
      : buildAppearanceElements(
          buildAppearanceObjects(node, geometry, context.getNode),
          context.makeId
        );
  const region =
    node.type === "image"
      ? {
          height: node.height,
          maxX: node.width,
          maxY: node.height,
          minX: 0,
          minY: 0,
          width: node.width,
        }
      : (getLeafEffectInk(node, geometry) ?? geometry.bbox);
  const placement = getNodeLocalMatrix(node, geometry.bbox);

  return {
    content: maskContent(node, content, region, placement, context),
    effects:
      node.type === "image" ? null : getLeafEffectPresentation(node, geometry),
    frame: getLeafFrame(node, geometry.bbox, context),
    key: node.id,
    opacity: ("opacity" in node ? node.opacity : undefined) ?? 1,
  };
};

// Containers paint their children in export space. A group's shadows read
// its children's stage ink; artboards clip to their frame and add opacity.
const getContainerLayer = (
  node: ArtboardNodeDocument | GroupNodeDocument,
  context: ExportContext
): ExportLayer => {
  const children = context.paintChildren(node.id, context);

  if (node.type === "artboard") {
    const backgroundRect: SvgElement[] =
      context.editable && node.background
        ? [
            {
              attributes: {
                fill: node.background,
                height: format(node.height),
                "punch:role": "background",
                width: format(node.width),
                x: format(getNodeX(node) - context.offsetX),
                y: format(getNodeY(node) - context.offsetY),
              },
              key: `${node.id}-bg`,
              tag: "rect",
            },
          ]
        : [];

    return {
      content: [...backgroundRect, ...clipToArtboard(node, children, context)],
      effects: null,
      frame: null,
      key: node.id,
      opacity: node.opacity ?? 1,
    };
  }

  const ink = unionBounds(
    context.inkSource
      .getChildNodeIds(node.id)
      .map(context.readInk)
      .filter(Boolean) as Bounds[]
  );

  if (!ink) {
    return {
      content: children,
      effects: null,
      frame: null,
      key: node.id,
      opacity: node.opacity ?? 1,
    };
  }

  const exportInk = shiftBounds(ink, -context.offsetX, -context.offsetY);
  const presentation = getEffectPresentation(getNodeEffects(node), ink);

  return {
    content: maskContent(node, children, exportInk, IDENTITY_MATRIX, context),
    effects: presentation && { ...presentation, ink: exportInk },
    frame: null,
    key: node.id,
    opacity: node.opacity ?? 1,
  };
};

// `placement` takes the node's content space into document space; for a
// group content space is document space, shifted into export space.
const maskContent = (
  node: NodeDocument,
  content: SvgElement[],
  region: Bounds,
  placement: Matrix,
  context: ExportContext
) => {
  const plan = getMaskPlan(node);

  if (!plan) {
    return content;
  }

  const isGroup = node.type === "group";
  const exportShift = isGroup
    ? { ...IDENTITY_MATRIX, e: -context.offsetX, f: -context.offsetY }
    : IDENTITY_MATRIX;
  const parentToContent = invertMatrix(placement) ?? IDENTITY_MATRIX;
  const getToContent = (mask: PixelMaskPlan | VectorMaskPlan) =>
    mask.space === "parent"
      ? multiplyMatrix(
          exportShift,
          multiplyMatrix(parentToContent, mask.matrix)
        )
      : exportShift;

  return wrapMaskElements(content, plan, {
    content: region,
    editable: context.editable,
    getToContent,
    makeId: context.makeId,
    ownerKey: node.id,
    resolveMaskHref: context.resolveAssetHref
      ? (src) => context.resolveAssetHref?.(src, "image/png") ?? src
      : undefined,
  });
};

const clipToArtboard = (
  node: ArtboardNodeDocument,
  children: SvgElement[],
  context: ExportContext
): SvgElement[] => {
  if (children.length === 0) {
    return children;
  }

  const id = context.makeId(JSON.stringify(["artboard-clip", node.id]));
  const rect: SvgElement = {
    attributes: {
      height: format(node.height),
      width: format(node.width),
      x: format(getNodeX(node) - context.offsetX),
      y: format(getNodeY(node) - context.offsetY),
    },
    key: "rect",
    tag: "rect",
  };

  return [
    {
      attributes: {},
      children: [
        {
          attributes: { clipPathUnits: "userSpaceOnUse", id },
          children: [rect],
          key: id,
          tag: "clipPath",
        },
      ],
      key: `${id}-defs`,
      tag: "defs",
    },
    {
      attributes: {
        "clip-path": `url(#${id})`,
        ...(context.editable ? { "punch:role": "artboard-clip" } : {}),
      },
      children,
      key: `${id}-content`,
      tag: "g",
    },
  ];
};
