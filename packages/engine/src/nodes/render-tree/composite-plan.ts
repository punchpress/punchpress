import type {
  LayerMaskDocument,
  NodeDocument,
  VectorMaskDocument,
} from "@punchpress/punch-schema";
import {
  type DropShadow,
  getNodeEffects,
} from "../../appearance/effects/effect-model";
import {
  getMaskPlan,
  getPaintUnits,
  type Matrix,
} from "../../appearance/masks/mask-plan";
import { getContentScale } from "../../appearance/masks/mask-rebase";
import {
  getContentMatrix,
  getMaskMatrix,
} from "../../appearance/masks/mask-space";
import { getVectorMaskPathData } from "../../appearance/masks/vector-mask";
import type { Editor } from "../../editor";
import {
  getNodeLocalMatrix,
  IDENTITY_MATRIX,
  multiplyMatrix,
} from "../../selection/transform/node-transform-matrix";
import { buildNodeCapabilityGeometry } from "../node-capabilities";
import type { NodeRenderGeometry } from "../node-capabilities-types";
import type {
  CompositeContent,
  CompositeNode,
  CompositePlan,
  CompositeUnit,
  PaintUnitEntry,
} from "./composite-plan-types";
import { getSvgContent } from "./composite-svg-content";
import { createOutputInkReader, getEditorInkSource } from "./output-ink";

export type { CompositeContent, CompositeNode, CompositePlan, CompositeUnit };

export const isCompositedNode = (node: NodeDocument, maskView: string | null) =>
  Boolean(getMaskPlan(node, { livePixels: true })) || maskView === node.id;

// A single-node resize preview: the node as the gesture would commit it.
interface PreviewNode {
  geometry: NodeRenderGeometry | null;
  node: NodeDocument;
}

interface PlanReader {
  editor: Editor;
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
  editor: Editor,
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
  editor: Editor,
  nodeId: string,
  previewId: string,
  nodeUpdate: unknown
) => {
  const node = editor.getNode(previewId);
  if (!node) {
    return null;
  }

  const merged = {
    ...node,
    ...(nodeUpdate as object),
    ...("transform" in node
      ? {
          transform: {
            ...node.transform,
            ...((nodeUpdate as { transform?: object })?.transform || {}),
          },
        }
      : {}),
  } as NodeDocument;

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

const getSiblingUnits = (
  reader: PlanReader,
  parentId: string
): PaintUnitEntry[] => {
  const { editor, preview } = reader;
  const siblings = editor
    .getChildNodeIds(parentId)
    .map((id: string) =>
      preview && id === preview.node.id ? preview.node : editor.getNode(id)
    )
    .filter((node: NodeDocument | null): node is NodeDocument => Boolean(node));

  return getPaintUnits(siblings) as PaintUnitEntry[];
};

const buildUnits = (reader: PlanReader, parentId: string): CompositeUnit[] =>
  getSiblingUnits(reader, parentId).flatMap((unit) => {
    const built = buildUnit(reader, unit);
    return built ? [built] : [];
  });

const buildUnit = (
  reader: PlanReader,
  unit: PaintUnitEntry
): CompositeUnit | null => {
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

const buildNode = (reader: PlanReader, node: NodeDocument): CompositeNode => {
  const { editor } = reader;
  const matrix = getNodeContentMatrix(reader, node);
  const linkedMatrix = getLinkedMaskMatrix(reader, node, matrix);
  const mask = "mask" in node ? node.mask : undefined;
  const vectorMask = "vectorMask" in node ? node.vectorMask : undefined;
  const getMatrix = (entry: LayerMaskDocument | VectorMaskDocument) =>
    entry.linked || !entry.placement
      ? linkedMatrix
      : getMaskMatrix(
          editor,
          node,
          entry as { linked: boolean; placement: readonly number[] }
        );

  return {
    content: getContent(reader, node),
    effects: getNodeEffects(node).filter(
      (effect): effect is DropShadow =>
        effect.kind === "drop-shadow" && effect.enabled && effect.opacity > 0
    ),
    id: node.id,
    mask: getMaskPlan(node, { livePixels: true }),
    maskLinked: mask ? isLinked(mask) : true,
    maskMatrix: mask ? getMatrix(mask) : null,
    maskOutside: mask?.outside ?? null,
    matrix,
    opacity: typeof node.opacity === "number" ? node.opacity : 1,
    showMask: editor.getMaskView() === node.id,
    vectorMaskLinked: vectorMask ? isLinked(vectorMask) : true,
    vectorMaskMatrix: vectorMask ? getMatrix(vectorMask) : null,
    vectorMaskPath: vectorMask
      ? getVectorMaskPathData(vectorMask.contours)
      : null,
  };
};

const isLinked = (mask: { linked?: boolean; placement?: unknown }) =>
  Boolean(mask.linked || !mask.placement);

// getContentMatrix, but from the preview's geometry for the resized node.
// Linked masks live in content space. A resize preview that grows a leaf's
// content space stretches them by the scale the commit applies to them.
const getLinkedMaskMatrix = (
  reader: PlanReader,
  node: NodeDocument,
  matrix: Matrix
) => {
  const committed =
    reader.preview?.node === node ? reader.editor.getNode(node.id) : null;
  const scale = committed ? getContentScale(committed, node) : null;
  return scale
    ? multiplyMatrix(matrix, { a: scale.x, b: 0, c: 0, d: scale.y, e: 0, f: 0 })
    : matrix;
};

const getNodeContentMatrix = (
  reader: PlanReader,
  node: NodeDocument
): Matrix => {
  if (reader.preview?.node !== node) {
    return getContentMatrix(reader.editor, node);
  }

  return node.type === "group"
    ? IDENTITY_MATRIX
    : getNodeLocalMatrix(node, reader.preview?.geometry?.bbox);
};

const getContent = (
  reader: PlanReader,
  node: NodeDocument
): CompositeContent => {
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
      src: node.src ?? "",
      width: node.width,
    };
  }

  const isPreview = Boolean(preview && preview.node === node);
  const geometry =
    isPreview && preview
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

  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord);

  return (
    leftKeys.length === Object.keys(rightRecord).length &&
    leftKeys.every((key) => isEqual(leftRecord[key], rightRecord[key]))
  );
};
