import type { EffectDocument } from "./effects-schema";
import type { LayerMaskDocument, VectorMaskDocument } from "./mask-schema";
import {
  layerColorSchema,
  type TransformDocument,
  type WarpDocument,
} from "./schema";
import {
  parseBoolean,
  parseJson,
  parseNumber,
  shiftPlacement,
} from "./svg-node-attribute-helpers";

export const parseTransformAttrs = (
  attrs: Readonly<Record<string, string>>,
  offsetX: number,
  offsetY: number
): TransformDocument => ({
  rotation: parseNumber(attrs["punch:rotation"], 0),
  scaleX: parseNumber(attrs["punch:scale-x"], 1),
  scaleY: parseNumber(attrs["punch:scale-y"], 1),
  x: parseNumber(attrs["punch:x"], 0) + offsetX,
  y: parseNumber(attrs["punch:y"], 0) + offsetY,
});

export const parseWarpAttrs = (
  attrs: Readonly<Record<string, string>>
): WarpDocument => {
  const kind = attrs["punch:warp"] || "none";

  if (kind === "arch") {
    return {
      bend: parseNumber(attrs["punch:bend"], 0.4),
      kind: "arch",
    };
  }

  if (kind === "wave") {
    return {
      amplitude: parseNumber(attrs["punch:amplitude"], 24),
      cycles: parseNumber(attrs["punch:cycles"], 1),
      kind: "wave",
    };
  }

  if (kind === "slant") {
    return {
      kind: "slant",
      rise: parseNumber(attrs["punch:rise"], -120),
    };
  }

  if (kind === "circle") {
    return {
      inverted: parseBoolean(attrs["punch:inverted"], false),
      kind: "circle",
      pathPosition: parseNumber(attrs["punch:path-position"], 0),
      radius: parseNumber(attrs["punch:radius"], 180),
      sweepDeg: parseNumber(attrs["punch:sweep-deg"], 100),
    };
  }

  return { kind: "none" };
};

export const parseMaskAndEffectAttrs = (
  attrs: Readonly<Record<string, string>>,
  offsetX: number,
  offsetY: number,
  maskHref?: string | null
) => {
  const blendMode = attrs["punch:blend"] as
    | import("./mask-schema").BlendMode
    | undefined;
  const clipped = parseBoolean(attrs["punch:clipped"], false)
    ? true
    : undefined;
  const effects = parseJson<EffectDocument[]>(attrs["punch:effects"]);
  const rawMask = parseJson<LayerMaskDocument & { href?: string | null }>(
    attrs["punch:mask"]
  );
  const rawVectorMask = parseJson<VectorMaskDocument>(
    attrs["punch:vector-mask"]
  );

  let mask: LayerMaskDocument | undefined;
  if (rawMask) {
    const { href, ...maskRest } = rawMask;
    const resolvedSrc = maskHref ?? href ?? rawMask.src ?? undefined;
    mask = {
      ...maskRest,
      placement: shiftPlacement(rawMask.placement, offsetX, offsetY),
      ...(resolvedSrc ? { src: resolvedSrc } : {}),
    };
  }

  const vectorMask = rawVectorMask
    ? {
        ...rawVectorMask,
        placement: shiftPlacement(rawVectorMask.placement, offsetX, offsetY),
      }
    : undefined;

  return {
    ...(blendMode ? { blendMode } : {}),
    ...(attrs["punch:alpha-locked"] === "true" ? { alphaLocked: true } : {}),
    ...(clipped !== undefined ? { clipped } : {}),
    ...(effects !== undefined ? { effects } : {}),
    ...(mask !== undefined ? { mask } : {}),
    ...(vectorMask !== undefined ? { vectorMask } : {}),
  };
};

export const parseLayerAttrs = (attrs: Readonly<Record<string, string>>) => ({
  ...(attrs["punch:name"] ? { name: attrs["punch:name"] } : {}),
  ...(attrs["punch:locked"] === "true" ? { locked: true } : {}),
  ...(attrs["punch:layer-color"]
    ? { layerColor: layerColorSchema.parse(attrs["punch:layer-color"]) }
    : {}),
});
