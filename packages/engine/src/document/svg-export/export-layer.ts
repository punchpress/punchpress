import {
  buildAppearanceElements,
  type SvgElement,
} from "../../appearance/appearance-elements";
import { buildAppearanceObjects } from "../../appearance/appearance-render-plan";
import type { Bounds } from "../../appearance/appearance-types";
import {
  type EffectPresentation,
  getEffectPresentation,
} from "../../effects/effect-filter";
import { getLeafEffectInk } from "../../effects/effect-ink";
import { getNodeEffects } from "../../effects/effect-model";
import { getLeafEffectPresentation } from "../../effects/effect-owner";
import { wrapMaskElements } from "../../masks/mask-elements";
import { getMaskPlan, type Matrix } from "../../masks/mask-plan";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../../nodes/text/model";
import { format } from "../../primitives/math";
import { unionBounds } from "../../render-tree/output-ink";
import {
  getNodeLocalMatrix,
  IDENTITY_MATRIX,
  invertMatrix,
  multiplyMatrix,
} from "../../transform/node-transform-matrix";
import type { ExportContext } from "./export-context";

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
  node,
  context: ExportContext
): ExportLayer | null => {
  if (node.type === "group" || node.type === "artboard") {
    return getContainerLayer(node, context);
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
    opacity: node.opacity ?? 1,
  };
};

// Containers paint their children in export space. A group's shadows read
// its children's stage ink; artboards clip to their frame and add opacity.
const getContainerLayer = (node, context: ExportContext): ExportLayer => {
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
      content: [
        ...backgroundRect,
        ...clipToArtboard(node, children, context),
      ],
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

  const exportInk = shift(ink, -context.offsetX, -context.offsetY);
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
  node,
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
  const getToContent = (mask) =>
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
  node,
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

// The payload placed at its base rect, clipped to the visible bounds.
export const getImageElement = (node, context: ExportContext): SvgElement => {
  const href =
    node.src && context.resolveAssetHref
      ? context.resolveAssetHref(node.src, node.mimeType)
      : node.src;

  return {
    attributes: {
      x: "0",
      y: "0",
      width: format(node.width),
      height: format(node.height),
      overflow: "hidden",
    },
    children: href
      ? [
          {
            attributes: {
              href,
              x: format(node.baseX ?? 0),
              y: format(node.baseY ?? 0),
              width: format(node.baseWidth ?? node.width),
              height: format(node.baseHeight ?? node.height),
              preserveAspectRatio: "none",
            },
            key: "image",
            tag: "image",
          },
        ]
      : [],
    key: node.id,
    tag: "svg",
  };
};

const getLeafFrame = (node, bbox, context: ExportContext) => {
  const translate = `translate(${format(getNodeX(node) - context.offsetX)} ${format(
    getNodeY(node) - context.offsetY
  )})`;
  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (!(rotation || scaleX !== 1 || scaleY !== 1)) {
    return translate;
  }

  const centerX = (bbox.minX + bbox.maxX) / 2;
  const centerY = (bbox.minY + bbox.maxY) / 2;

  return [
    translate,
    `translate(${format(centerX)} ${format(centerY)})`,
    rotation ? `rotate(${format(rotation)})` : "",
    scaleX !== 1 || scaleY !== 1
      ? `scale(${format(scaleX)} ${format(scaleY)})`
      : "",
    `translate(${format(-centerX)} ${format(-centerY)})`,
  ]
    .filter(Boolean)
    .join(" ");
};

const shift = (bounds: Bounds, dx: number, dy: number): Bounds => ({
  ...bounds,
  maxX: bounds.maxX + dx,
  maxY: bounds.maxY + dy,
  minX: bounds.minX + dx,
  minY: bounds.minY + dy,
});
