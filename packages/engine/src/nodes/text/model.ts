import {
  createLocalFontDescriptor,
  type LocalFontDescriptor,
  type LocalFontOption,
  type NodeDocument,
  ROOT_PARENT_ID,
  type TextNodeDocument,
  type TransformDocument,
  type WarpDocument,
} from "@punchpress/punch-schema";
import { createSolidAppearance } from "../../appearance/appearance-layers";
import type {
  HasTransform,
  MaybeHasTransform,
} from "../../primitives/geometry-types";
import {
  DEFAULT_TEXT_CONTENT,
  DEFAULT_TEXT_POSITION,
  DEFAULT_TEXT_STYLE,
} from "./text-defaults";
import { estimateBounds } from "./warp-layout";

export const ARCH_BEND_LIMIT = 2;
export const WAVE_CYCLES_MAX = 3;
export const WAVE_CYCLES_MIN = 0.1;
export const DEFAULT_SLANT_RISE = -120;
const DEFAULT_CIRCLE_SWEEP_DEG = 100;

type WarpDefaultNodeInput =
  | NodeDocument
  | Partial<TextNodeDocument>
  | null
  | undefined;

const getDefaultCircleWarp = (
  node: WarpDefaultNodeInput
): Extract<WarpDocument, { kind: "circle" }> => {
  const sampleNode =
    node?.type === "text" &&
    typeof node.fontSize === "number" &&
    typeof node.text === "string"
      ? {
          fontSize: node.fontSize,
          text: node.text,
          tracking: node.tracking,
          type: "text" as const,
        }
      : {
          fontSize: DEFAULT_TEXT_STYLE.fontSize,
          text: DEFAULT_TEXT_CONTENT,
          type: "text" as const,
        };
  const bounds = estimateBounds(sampleNode);
  const sweepRadians = (DEFAULT_CIRCLE_SWEEP_DEG * Math.PI) / 180;
  const radius = Math.max(bounds.width / sweepRadians, bounds.height * 0.9, 1);

  return {
    kind: "circle",
    inverted: false,
    pathPosition: 0,
    radius: Math.round(radius),
    sweepDeg: DEFAULT_CIRCLE_SWEEP_DEG,
  };
};

export const createId = () => {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `node-${Math.random().toString(36).slice(2, 10)}`;
};

export const getDefaultWarp = (
  kind: WarpDocument["kind"] | string,
  node?: WarpDefaultNodeInput
): WarpDocument => {
  if (kind === "arch") {
    return { kind: "arch", bend: 0.4 };
  }

  if (kind === "wave") {
    return { kind: "wave", amplitude: 24, cycles: 1 };
  }

  if (kind === "slant") {
    return { kind: "slant", rise: DEFAULT_SLANT_RISE };
  }

  if (kind === "circle") {
    return getDefaultCircleWarp(node);
  }

  return { kind: "none" };
};

export const isNodeVisible = (
  node: { visible?: boolean } | null | undefined
) => {
  return node?.visible !== false;
};

export const getNodeTransform = <TNode extends HasTransform>(node: TNode) => {
  return node.transform;
};

export const getNodeX = (node: MaybeHasTransform) => {
  return "transform" in node ? (node.transform?.x ?? 0) : 0;
};

export const getNodeY = (node: MaybeHasTransform) => {
  return "transform" in node ? (node.transform?.y ?? 0) : 0;
};

export const getNodeRotation = (node: MaybeHasTransform | null | undefined) => {
  return node && "transform" in node ? (node.transform?.rotation ?? 0) : 0;
};

export const getNodeScaleX = (node: MaybeHasTransform) => {
  return "transform" in node ? node.transform?.scaleX : undefined;
};

export const getNodeScaleY = (node: MaybeHasTransform) => {
  return "transform" in node ? node.transform?.scaleY : undefined;
};

export const getNodeCssTransform = (node: MaybeHasTransform) => {
  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  return rotation || scaleX !== 1 || scaleY !== 1
    ? `rotate(${rotation}deg) scale(${scaleX}, ${scaleY})`
    : undefined;
};

export const withNodeTransform = <TNode extends HasTransform>(
  node: TNode,
  transformPatch: Partial<TransformDocument>
): TNode => {
  return {
    ...node,
    transform: {
      ...node.transform,
      ...transformPatch,
    },
  };
};

export const createDefaultNode = (
  font?: Partial<LocalFontDescriptor> | LocalFontOption | null
): TextNodeDocument => {
  return {
    id: createId(),
    parentId: ROOT_PARENT_ID,
    type: "text",
    text: DEFAULT_TEXT_CONTENT,
    font: createLocalFontDescriptor(font),
    fontSize: DEFAULT_TEXT_STYLE.fontSize,
    tracking: DEFAULT_TEXT_STYLE.tracking,
    appearance: createSolidAppearance({ fill: DEFAULT_TEXT_STYLE.fill }),
    opacity: 1,
    visible: true,
    warp: { kind: "none" },
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: DEFAULT_TEXT_POSITION.x,
      y: DEFAULT_TEXT_POSITION.y,
    },
  };
};
