import type {
  NodeDocument,
  VectorContourDocument,
  WarpDocument,
} from "@punchpress/punch-schema";
import { getNodeLocalMatrix } from "../affine-matrix";
import type { Editor } from "../editor";
import { format } from "../math";
import { isTransparentArtboardBackground } from "./artboard/artboard-background";
import { getPathNodeContours } from "./path/path-contours";
import type { Bounds, Point } from "./primitives/geometry-types";
import { getNodeLocalPoint } from "./primitives/rotation";
import {
  type CompositePlan,
  getCompositePlan,
} from "./render-tree/composite-plan";
import {
  ARCH_BEND_LIMIT,
  getDefaultWarp,
  getNodeCssTransform,
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
  isNodeVisible,
  WAVE_CYCLES_MAX,
  WAVE_CYCLES_MIN,
} from "./text/model";
import { TEXT_TRACKING_RANGE } from "./text/tracking";

type MaybeTransformNode = Parameters<typeof getNodeCssTransform>[0];
type LocalMatrixNode = Parameters<typeof getNodeLocalMatrix>[0];
type LocalMatrixResult = ReturnType<typeof getNodeLocalMatrix>;
type LocalPointNode = Parameters<typeof getNodeLocalPoint>[0];
type WarpDefaultNode = Parameters<typeof getDefaultWarp>[1];

export interface TextFieldLimits {
  readonly archBendLimit: number;
  readonly trackingRange: { readonly max: number; readonly min: number };
  readonly waveCyclesMax: number;
  readonly waveCyclesMin: number;
}

const TEXT_FIELD_LIMITS: TextFieldLimits = {
  archBendLimit: ARCH_BEND_LIMIT,
  trackingRange: TEXT_TRACKING_RANGE,
  waveCyclesMax: WAVE_CYCLES_MAX,
  waveCyclesMin: WAVE_CYCLES_MIN,
};

export interface EditorNodePresentationSlice {
  getCompositePlan(
    nodeId: string,
    resize?: { nodeId: string; nodeUpdate: unknown }
  ): CompositePlan | null;
  getDefaultWarp(
    kind: WarpDocument["kind"] | string,
    node?: WarpDefaultNode
  ): WarpDocument;
  getEditableContours(nodeId: string): VectorContourDocument[];
  getNodeCssTransform(node: MaybeTransformNode): string | undefined;
  getNodeLocalMatrix(
    node: LocalMatrixNode,
    bounds: Bounds | null | undefined
  ): LocalMatrixResult;
  getNodeLocalPoint(node: LocalPointNode, bounds: Bounds, point: Point): Point;
  getNodeRotation(
    nodeOrId: string | MaybeTransformNode | null | undefined
  ): number;
  getNodeSvgMatrixTransform(
    node: LocalMatrixNode,
    bbox: Bounds | null | undefined
  ): string | null;
  isNodeVisible(node: { visible?: boolean } | null | undefined): boolean;
  isTransparentArtboardBackground(background: unknown): boolean;
  readonly textFieldLimits: TextFieldLimits;
}

export const editorNodePresentationSlice: EditorNodePresentationSlice &
  ThisType<Editor> = {
  get textFieldLimits() {
    return TEXT_FIELD_LIMITS;
  },

  getCompositePlan(nodeId, resize) {
    return getCompositePlan(this, nodeId, resize);
  },

  getEditableContours(nodeId) {
    const node = this.getNode(nodeId);
    if (node?.type === "path") {
      return getPathNodeContours(node);
    }

    if (
      node?.type === "vector" &&
      "contours" in node &&
      Array.isArray(node.contours)
    ) {
      return node.contours as VectorContourDocument[];
    }

    return [];
  },

  getDefaultWarp(kind, node) {
    return getDefaultWarp(kind, node);
  },

  getNodeCssTransform(node) {
    return getNodeCssTransform(node);
  },

  getNodeLocalMatrix(node, bounds) {
    return getNodeLocalMatrix(node, bounds);
  },

  getNodeLocalPoint(node, bounds, point) {
    return getNodeLocalPoint(node, bounds, point);
  },

  getNodeRotation(nodeOrId) {
    const node =
      typeof nodeOrId === "string"
        ? (this.getNode(nodeOrId) as MaybeTransformNode | null)
        : nodeOrId;
    return getNodeRotation(node) || 0;
  },

  getNodeSvgMatrixTransform(node, bbox) {
    if (!(node && bbox)) {
      return null;
    }

    const x = getNodeX(node) || 0;
    const y = getNodeY(node) || 0;
    const rotation = getNodeRotation(node) || 0;
    const scaleX = getNodeScaleX(node) ?? 1;
    const scaleY = getNodeScaleY(node) ?? 1;

    if (!(x || y || rotation || scaleX !== 1 || scaleY !== 1)) {
      return null;
    }

    const matrix = getNodeLocalMatrix(node, bbox);
    return `matrix(${format(matrix.a)} ${format(matrix.b)} ${format(matrix.c)} ${format(matrix.d)} ${format(matrix.e)} ${format(matrix.f)})`;
  },

  isNodeVisible(node) {
    return isNodeVisible(node);
  },

  isTransparentArtboardBackground(background) {
    return isTransparentArtboardBackground(background);
  },
};

export type { NodeDocument };
