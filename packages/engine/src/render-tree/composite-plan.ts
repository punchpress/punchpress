import type { Bounds } from "../appearance/appearance-types";
import { type DropShadow, getNodeEffects } from "../effects/effect-model";
import {
  getMaskPlan,
  getPaintUnits,
  type MaskPlan,
  type Matrix,
} from "../masks/mask-plan";
import { getContentScale } from "../masks/mask-rebase";
import { getContentMatrix, getMaskMatrix } from "../masks/mask-space";
import { getVectorMaskPathData } from "../masks/vector-mask";
import { buildNodeCapabilityGeometry } from "../nodes/node-capabilities";
import {
  getNodeLocalMatrix,
  IDENTITY_MATRIX,
  multiplyMatrix,
} from "../transform/node-transform-matrix";
import { getSvgContent, type SvgContent } from "./composite-svg-content";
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
  | SvgContent
  | { kind: "none" };

export interface CompositeNode {
  content: CompositeContent;
  effects: readonly DropShadow[];
  id: string;
  mask: MaskPlan | null;
  // Linked masks move with their layer; unlinked ones keep their placement.
  maskLinked: boolean;
  // Layer and vector mask space into document space.
  maskMatrix: Matrix | null;
  // The layer mask's value outside its pixels, for mask view.
  maskOutside: 0 | 255 | null;
  // Content space into document space.
  matrix: Matrix;
  opacity: number;
  // Mask view: the layer mask alone, as grayscale, in place of the layer.
  showMask: boolean;
  vectorMaskLinked: boolean;
  vectorMaskMatrix: Matrix | null;
  // The vector mask's outline as SVG path data, in its mask space; "" for a
  // mask with no contours, which hides everything.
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

// A single-node resize preview: the node as the gesture would commit it.
interface PreviewNode {
  geometry: any;
  node: any;
}

interface PlanReader {
  editor;
  preview: PreviewNode | null;
}

const cacheByEditor = new WeakMap<
  object,
  Map<string, { inputs: unknown[]; plan: CompositePlan }>
>();

// The paint unit rooted at `nodeId` (a masked node or a clip base). Rebuilt
// when the document, fonts, or mask view change, but an equal rebuild returns
// the previous plan, so composites an edit does not touch keep their paint.
// With `resize`, the plan as a single-node resize preview would leave it,
// uncached.
export const getCompositePlan = (
  editor,
  nodeId: string,
  resize?: { nodeId: string; nodeUpdate: unknown }
) => {
  if (resize) {
    return getResizePlan(editor, nodeId, resize.nodeId, resize.nodeUpdate);
  }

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

  const built = buildPlan({ editor, preview: null }, nodeId);

  if (!built) {
    byId.delete(nodeId);
    return null;
  }

  const plan = cached && isEqual(cached.plan, built) ? cached.plan : built;

  byId.set(nodeId, { inputs, plan });
  return plan;
};

// `nodeUpdate` merged into `previewId`, its geometry rebuilt.
const getResizePlan = (
  editor,
  nodeId: string,
  previewId: string,
  nodeUpdate
) => {
  const node = editor.getNode(previewId);

  if (!node) {
    return null;
  }

  const merged = {
    ...node,
    ...(nodeUpdate as object),
    transform: {
      ...node.transform,
      ...((nodeUpdate as { transform?: object })?.transform || {}),
    },
  };

  return buildPlan(
    {
      editor,
      preview: { geometry: buildNodeCapabilityGeometry(merged), node: merged },
    },
    nodeId
  );
};

const buildPlan = (
  reader: PlanReader,
  nodeId: string
): CompositePlan | null => {
  const { editor } = reader;
  const unit = buildRootUnit(reader, nodeId);

  if (!unit) {
    return null;
  }

  return {
    ink:
      reader.preview || hasMaskView(unit)
        ? null
        : createOutputInkReader(getEditorInkSource(editor))(nodeId),
    unit,
  };
};

const buildRootUnit = (
  reader: PlanReader,
  nodeId: string
): CompositeUnit | null => {
  const node = reader.editor.getNode(nodeId);

  if (!node) {
    return null;
  }

  const unit = getSiblingUnits(reader, node.parentId).find((candidate) =>
    candidate.kind === "clip"
      ? candidate.base.id === nodeId
      : candidate.node.id === nodeId
  );

  return unit ? buildUnit(reader, unit) : null;
};

const getSiblingUnits = (reader: PlanReader, parentId: string) => {
  const { editor, preview } = reader;
  const siblings: any[] = editor
    .getChildNodeIds(parentId)
    .map((id) => (id === preview?.node.id ? preview.node : editor.getNode(id)))
    .filter(Boolean);

  return getPaintUnits(siblings);
};

const buildUnits = (reader: PlanReader, parentId: string): CompositeUnit[] =>
  getSiblingUnits(reader, parentId).flatMap((unit) => {
    const built = buildUnit(reader, unit);
    return built ? [built] : [];
  });

const buildUnit = (reader: PlanReader, unit): CompositeUnit | null => {
  if (unit.kind === "node") {
    return unit.node.visible === false
      ? null
      : { kind: "node", node: buildNode(reader, unit.node) };
  }

  if (unit.base.visible === false) {
    return null;
  }

  return {
    base: buildNode(reader, unit.base),
    clipped: unit.clipped
      .filter((node) => node.visible !== false)
      .map((node) => buildNode(reader, node)),
    kind: "clip",
  };
};

const buildNode = (reader: PlanReader, node): CompositeNode => {
  const { editor } = reader;
  const matrix = getNodeContentMatrix(reader, node);
  const linkedMatrix = getLinkedMaskMatrix(reader, node, matrix);
  const getMatrix = (mask) =>
    mask.linked || !mask.placement
      ? linkedMatrix
      : getMaskMatrix(editor, node, mask);

  return {
    content: getContent(reader, node),
    effects: getNodeEffects(node).filter(
      (effect): effect is DropShadow =>
        effect.kind === "drop-shadow" && effect.enabled && effect.opacity > 0
    ),
    id: node.id,
    mask: getMaskPlan(node, { livePixels: true }),
    maskLinked: node.mask ? isLinked(node.mask) : true,
    maskMatrix: node.mask ? getMatrix(node.mask) : null,
    maskOutside: node.mask?.outside ?? null,
    matrix,
    opacity: typeof node.opacity === "number" ? node.opacity : 1,
    showMask: editor.getMaskView() === node.id,
    vectorMaskLinked: node.vectorMask ? isLinked(node.vectorMask) : true,
    vectorMaskMatrix: node.vectorMask ? getMatrix(node.vectorMask) : null,
    vectorMaskPath: node.vectorMask
      ? getVectorMaskPathData(node.vectorMask.contours)
      : null,
  };
};

const isLinked = (mask: { linked: boolean; placement: unknown }) =>
  mask.linked || !mask.placement;

// getContentMatrix, but from the preview's geometry for the resized node.
// Linked masks live in content space. A resize preview that grows a leaf's
// content space stretches them by the scale the commit applies to them.
const getLinkedMaskMatrix = (reader: PlanReader, node, matrix: Matrix) => {
  const scale =
    reader.preview?.node === node
      ? getContentScale(reader.editor.getNode(node.id), node)
      : null;

  return scale
    ? multiplyMatrix(matrix, { a: scale.x, b: 0, c: 0, d: scale.y, e: 0, f: 0 })
    : matrix;
};

const getNodeContentMatrix = (reader: PlanReader, node): Matrix => {
  if (reader.preview?.node !== node) {
    return getContentMatrix(reader.editor, node);
  }

  return node.type === "group"
    ? IDENTITY_MATRIX
    : getNodeLocalMatrix(node, reader.preview.geometry?.bbox);
};

const getContent = (reader: PlanReader, node): CompositeContent => {
  const { editor, preview } = reader;

  if (node.type === "group") {
    return { kind: "group", units: buildUnits(reader, node.id) };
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

  const isPreview = preview?.node === node;
  const geometry = isPreview
    ? preview.geometry
    : editor.getNodeRenderGeometry(node.id);
  const paintNode = isPreview ? node : editor.getPaintNode(node.id) || node;

  if (!geometry?.paths?.length) {
    return { kind: "none" };
  }

  return getSvgContent(paintNode, geometry, (id) => editor.getPaintNode(id));
};

const hasMaskView = (unit: CompositeUnit): boolean =>
  (unit.kind === "node" ? [unit.node] : [unit.base, ...unit.clipped]).some(
    (node) =>
      node.showMask ||
      (node.content.kind === "group" && node.content.units.some(hasMaskView))
  );

// Structural equality over plan data (numbers, strings, arrays, objects).
const isEqual = (left: unknown, right: unknown): boolean => {
  if (left === right) {
    return true;
  }

  if (!(
    left &&
    right &&
    typeof left === "object" &&
    typeof right === "object"
  )) {
    return false;
  }

  if (Array.isArray(left) !== Array.isArray(right)) {
    return false;
  }

  const leftKeys = Object.keys(left);

  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every((key) => isEqual(left[key], right[key]))
  );
};
