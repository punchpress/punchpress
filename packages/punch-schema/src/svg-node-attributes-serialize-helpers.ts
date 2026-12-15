import type { EffectDocument } from "./effects-schema";
import type { LayerMaskDocument, VectorMaskDocument } from "./mask-schema";
import type { TransformDocument, WarpDocument } from "./schema";
import {
  formatNum,
  type PunchSvgNodeAttributes,
  shiftPlacement,
  stableJsonStringify,
} from "./svg-node-attribute-helpers";

export const serializeTransformAttrs = (
  attrs: PunchSvgNodeAttributes,
  transform: Partial<TransformDocument> | undefined,
  offsetX: number,
  offsetY: number
) => {
  const x = transform?.x ?? 0;
  const y = transform?.y ?? 0;
  const rotation = transform?.rotation ?? 0;
  const scaleX = transform?.scaleX ?? 1;
  const scaleY = transform?.scaleY ?? 1;

  attrs["punch:x"] = formatNum(x - offsetX);
  attrs["punch:y"] = formatNum(y - offsetY);

  if (rotation !== 0) {
    attrs["punch:rotation"] = formatNum(rotation);
  }

  if (scaleX !== 1) {
    attrs["punch:scale-x"] = formatNum(scaleX);
  }

  if (scaleY !== 1) {
    attrs["punch:scale-y"] = formatNum(scaleY);
  }
};

export const serializeMaskAndEffectAttrs = (
  attrs: PunchSvgNodeAttributes,
  node: {
    alphaLocked?: boolean;
    blendMode?: string;
    clipped?: boolean;
    effects?: readonly EffectDocument[];
    mask?: LayerMaskDocument | null;
    vectorMask?: VectorMaskDocument | null;
  },
  offsetX: number,
  offsetY: number,
  maskHref?: string | null
) => {
  if (node.alphaLocked) attrs["punch:alpha-locked"] = "true";
  if (node.blendMode) attrs["punch:blend"] = node.blendMode;
  if (node.clipped) {
    attrs["punch:clipped"] = "true";
  }

  if (node.effects && node.effects.length > 0) {
    attrs["punch:effects"] = stableJsonStringify(node.effects);
  }

  if (node.mask) {
    const { src: _src, ...rest } = node.mask;
    const serializedMask: Record<string, unknown> = {
      ...rest,
      placement: shiftPlacement(node.mask.placement, -offsetX, -offsetY),
    };

    if (maskHref) {
      serializedMask.href = maskHref;
    }

    attrs["punch:mask"] = stableJsonStringify(serializedMask);
  }

  if (node.vectorMask) {
    attrs["punch:vector-mask"] = stableJsonStringify({
      ...node.vectorMask,
      placement: shiftPlacement(node.vectorMask.placement, -offsetX, -offsetY),
    });
  }
};

export const serializeWarpAttrs = (
  attrs: PunchSvgNodeAttributes,
  warp: WarpDocument
) => {
  attrs["punch:warp"] = warp.kind;

  if (warp.kind === "arch") {
    attrs["punch:bend"] = formatNum(warp.bend);
  } else if (warp.kind === "wave") {
    attrs["punch:amplitude"] = formatNum(warp.amplitude);
    attrs["punch:cycles"] = formatNum(warp.cycles);
  } else if (warp.kind === "slant") {
    attrs["punch:rise"] = formatNum(warp.rise);
  } else if (warp.kind === "circle") {
    attrs["punch:radius"] = formatNum(warp.radius);
    attrs["punch:sweep-deg"] = formatNum(warp.sweepDeg);
    attrs["punch:inverted"] = warp.inverted ? "true" : "false";
    attrs["punch:path-position"] = formatNum(warp.pathPosition);
  }
};
