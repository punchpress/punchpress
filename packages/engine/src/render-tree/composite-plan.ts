import { buildAppearanceElements } from "../appearance/appearance-elements";
import { buildAppearanceObjects } from "../appearance/appearance-render-plan";
import {
  createPaintIdAllocator,
  serializeSvgElements,
} from "../appearance/appearance-svg";
import type { Bounds } from "../appearance/appearance-types";
import { getLeafEffectInk } from "../effects/effect-ink";
import { type Effect, getNodeEffects } from "../effects/effect-model";
import {
  getMaskPlan,
  getPaintUnits,
  type MaskPlan,
  type Matrix,
} from "../masks/mask-plan";
import { getContentMatrix, getMaskMatrix } from "../masks/mask-space";
import { getVectorMaskPathData } from "../masks/vector-mask";
import { format } from "../primitives/math";
import { createOutputInkReader, getEditorInkSource } from "./output-ink";

// What the canvas compositor paints for one composite render item, mirroring
// the export paint tree: content, then masks, then shadows, then opacity,
// with clip stacks composited source-atop onto their base. Matrices map each
// space into document space; the compositor adds the camera.
export type CompositeUnit =
  | { kind: "node"; node: CompositeNode }
  | { base: CompositeNode; clipped: CompositeNode[]; kind: "clip" };

export type CompositeContent =
  | { kind: "group"; units: CompositeUnit[] }
  // An image's visible rect in its content space; pixels come from the
  // resident raster surface (or the decoded source before one exists).
  | { base: Bounds; height: number; kind: "image"; src: string; width: number }
  // Leaf artwork as a standalone SVG document covering `bounds`.
  | { bounds: Bounds; kind: "svg"; markup: string }
  | { kind: "none" };

export interface CompositeNode {
  content: CompositeContent;
  effects: readonly Effect[];
  id: string;
  mask: MaskPlan | null;
  // Layer and vector mask space into document space.
  maskMatrix: Matrix | null;
  // The layer mask's value outside its pixels, for mask view.
  maskOutside: 0 | 255 | null;
  // Content space into document space.
  matrix: Matrix;
  opacity: number;
  // Mask view: the layer mask alone, as grayscale, in place of the layer.
  showMask: boolean;
  vectorMaskMatrix: Matrix | null;
  // The vector mask's outline as SVG path data, in its mask space.
  vectorMaskPath: string | null;
}

export const isCompositedNode = (node, maskView: string | null) =>
  Boolean(getMaskPlan(node, { livePixels: true })) || maskView === node.id;

export interface CompositePlan {
  // Document-space bounds of everything the unit paints, shadows included;
  // null when mask view may paint past the layer's ink.
  ink: Bounds | null;
  unit: CompositeUnit;
}

const cacheByEditor = new WeakMap<
  object,
  Map<string, { inputs: unknown[]; plan: CompositePlan | null }>
>();

// The paint unit rooted at `nodeId` (a masked node or a clip base), rebuilt
// only when the document, fonts, or mask view change.
export const getCompositePlan = (editor, nodeId: string) => {
  const state = editor.getState();
  const inputs = [state.nodes, state.fontRevision, editor.getMaskView()];
  let byId = cacheByEditor.get(editor);

  if (!byId) {
    byId = new Map();
    cacheByEditor.set(editor, byId);
  }

  const cached = byId.get(nodeId);

  if (cached?.inputs.every((input, index) => input === inputs[index])) {
    return cached.plan;
  }

  const unit = buildRootUnit(editor, nodeId);
  const plan = unit
    ? {
        ink: editor.getMaskView()
          ? null
          : createOutputInkReader(getEditorInkSource(editor))(nodeId),
        unit,
      }
    : null;

  byId.set(nodeId, { inputs, plan });
  return plan;
};

const buildRootUnit = (editor, nodeId: string): CompositeUnit | null => {
  const node = editor.getNode(nodeId);

  if (!node) {
    return null;
  }

  const siblings: any[] = editor
    .getChildNodeIds(node.parentId)
    .map((id) => editor.getNode(id))
    .filter(Boolean);
  const unit = getPaintUnits(siblings).find((candidate) =>
    candidate.kind === "clip"
      ? candidate.base.id === nodeId
      : candidate.node.id === nodeId
  );

  return unit ? buildUnit(editor, unit) : null;
};

const buildUnits = (editor, parentId: string): CompositeUnit[] => {
  const siblings: any[] = editor
    .getChildNodeIds(parentId)
    .map((id) => editor.getNode(id))
    .filter(Boolean);

  return getPaintUnits(siblings).flatMap((unit) => {
    const built = buildUnit(editor, unit);
    return built ? [built] : [];
  });
};

const buildUnit = (editor, unit): CompositeUnit | null => {
  if (unit.kind === "node") {
    return unit.node.visible === false
      ? null
      : { kind: "node", node: buildNode(editor, unit.node) };
  }

  if (unit.base.visible === false) {
    return null;
  }

  return {
    base: buildNode(editor, unit.base),
    clipped: unit.clipped
      .filter((node) => node.visible !== false)
      .map((node) => buildNode(editor, node)),
    kind: "clip",
  };
};

const buildNode = (editor, node): CompositeNode => {
  return {
    content: getContent(editor, node),
    effects: getNodeEffects(node).filter(
      (effect) => effect.enabled && effect.opacity > 0
    ),
    id: node.id,
    mask: getMaskPlan(node, { livePixels: true }),
    maskMatrix: node.mask ? getMaskMatrix(editor, node, node.mask) : null,
    maskOutside: node.mask?.outside ?? null,
    matrix: getContentMatrix(editor, node),
    opacity: typeof node.opacity === "number" ? node.opacity : 1,
    showMask: editor.getMaskView() === node.id,
    vectorMaskMatrix: node.vectorMask
      ? getMaskMatrix(editor, node, node.vectorMask)
      : null,
    vectorMaskPath: node.vectorMask
      ? getVectorMaskPathData(node.vectorMask.contours)
      : null,
  };
};

const getContent = (editor, node): CompositeContent => {
  if (node.type === "group") {
    return { kind: "group", units: buildUnits(editor, node.id) };
  }

  if (node.type === "image") {
    return {
      base: {
        height: node.baseHeight ?? node.height,
        maxX: (node.baseX ?? 0) + (node.baseWidth ?? node.width),
        maxY: (node.baseY ?? 0) + (node.baseHeight ?? node.height),
        minX: node.baseX ?? 0,
        minY: node.baseY ?? 0,
        width: node.baseWidth ?? node.width,
      },
      height: node.height,
      kind: "image",
      src: node.src,
      width: node.width,
    };
  }

  const geometry = editor.getNodeRenderGeometry(node.id);
  const paintNode = editor.getPaintNode(node.id) || node;

  if (!geometry?.paths?.length) {
    return { kind: "none" };
  }

  return getSvgContent(paintNode, geometry, (id) => editor.getPaintNode(id));
};

const svgByGeometry = new WeakMap<object, WeakMap<object, CompositeContent>>();

// Appearance only: masks, shadows, and opacity composite on the canvas.
const getSvgContent = (
  paintNode,
  geometry,
  getPaintNode: (id: string) => unknown
): CompositeContent => {
  let byNode = svgByGeometry.get(geometry);
  const cached = byNode?.get(paintNode);

  if (cached) {
    return cached;
  }

  const ink = getLeafEffectInk(paintNode, geometry) ?? geometry.bbox;
  const bounds = padBounds(ink, 1);
  const body = serializeSvgElements(
    buildAppearanceElements(
      buildAppearanceObjects(paintNode, geometry, getPaintNode),
      createPaintIdAllocator()
    )
  );
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${format(bounds.width)}" height="${format(bounds.height)}" viewBox="${format(bounds.minX)} ${format(bounds.minY)} ${format(bounds.width)} ${format(bounds.height)}">${body}</svg>`;
  const content: CompositeContent = { bounds, kind: "svg", markup };

  if (!byNode) {
    byNode = new WeakMap();
    svgByGeometry.set(geometry, byNode);
  }

  byNode.set(paintNode, content);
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
