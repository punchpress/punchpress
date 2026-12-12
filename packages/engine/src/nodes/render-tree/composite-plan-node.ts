import type {
  LayerMaskDocument,
  NodeDocument,
  VectorMaskDocument,
} from "@punchpress/punch-schema";
import {
  type DropShadow,
  getNodeEffects,
} from "../../appearance/effects/effect-model";
import { getMaskPlan, type Matrix } from "../../appearance/masks/mask-plan";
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
import type { NodeRenderGeometry } from "../node-capabilities-types";
import type {
  CompositeContent,
  CompositeNode,
  CompositeUnit,
} from "./composite-plan-types";
import { getSvgContent } from "./composite-svg-content";

export interface PreviewNode {
  geometry: NodeRenderGeometry | null;
  node: NodeDocument;
}

export interface PlanReader {
  editor: Editor;
  preview: PreviewNode | null;
}

export const buildCompositeNode = (
  reader: PlanReader,
  node: NodeDocument,
  buildUnits: (reader: PlanReader, parentId: string) => CompositeUnit[]
): CompositeNode => {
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
    content: getCompositeContent(reader, node, buildUnits),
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

export const hasMaskView = (unit: CompositeUnit): boolean =>
  (unit.kind === "node" ? [unit.node] : [unit.base, ...unit.clipped]).some(
    (node) =>
      node.showMask ||
      (node.content.kind === "group" && node.content.units.some(hasMaskView))
  );

export const isPlanEqual = (left: unknown, right: unknown): boolean => {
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
    leftKeys.every((key) => isPlanEqual(leftRecord[key], rightRecord[key]))
  );
};

const isLinked = (mask: { linked?: boolean; placement?: unknown }) =>
  Boolean(mask.linked || !mask.placement);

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

const getCompositeContent = (
  reader: PlanReader,
  node: NodeDocument,
  buildUnits: (reader: PlanReader, parentId: string) => CompositeUnit[]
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
