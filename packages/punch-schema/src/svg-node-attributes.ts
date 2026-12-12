import type { AppearanceDocument } from "./appearance-schema";
import { ROOT_PARENT_ID } from "./constants";
import type { EffectDocument } from "./effects-schema";
import type { LayerMaskDocument, VectorMaskDocument } from "./mask-schema";
import {
  type ArtboardNodeDocument,
  type EmptyNodeDocument,
  type GroupNodeDocument,
  type ImageMimeTypeDocument,
  type ImageNodeDocument,
  type LocalFontDocument,
  type NodeDocument,
  nodeSchema,
  type PathNodeDocument,
  type ShapeKindDocument,
  type ShapeNodeDocument,
  type TextNodeDocument,
  type TransformDocument,
  type VectorNodeDocument,
  type WarpDocument,
} from "./schema";

export type PunchSvgNodeAttributes = Record<string, string>;

export interface SerializeNodeAttributesOptions {
  // Maps a text node's local font id to a relative folder font path (e.g. "fonts/<sha256>.otf").
  fontFile?: string | null;
  // Relative or inline href for a pixel layer mask (omitted when carried by <feImage> in single-file mode).
  maskHref?: string | null;
  // Coordinate origin subtracted from leaf node x/y and unlinked mask placement.
  offsetX?: number;
  offsetY?: number;
  // Selection channels with resolved hrefs (relative in folder mode, data URI in single-file mode).
  selectionChannels?: ReadonlyArray<{ id: string; name: string; src: string }>;
}

export interface HydrateNodeAttributesOptions {
  // Extracted <image href="..."> for image nodes.
  imageHref?: string | null;
  // Extracted <feImage punch:role="layer-mask-image" href="..."> for pixel masks.
  maskHref?: string | null;
  // Coordinate origin added back to leaf node x/y and unlinked mask placement.
  offsetX?: number;
  offsetY?: number;
  // Parent node id in the PunchPress tree.
  parentId: string;
}

const FNV_OFFSET_BASIS = 0xcbf2_9ce4_8422_2325n;
const FNV_PRIME = 0x0000_0100_0000_01b3n;
const FNV_MASK = 0xffff_ffff_ffff_ffffn;

export const computePunchHash = (value: string): string => {
  let hash = FNV_OFFSET_BASIS;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= BigInt(value.charCodeAt(index));
    hash = (hash * FNV_PRIME) & FNV_MASK;
  }

  return hash.toString(16).padStart(16, "0");
};

export const computeNodeSourceHash = (
  attrs: Readonly<Record<string, string>>
): string => {
  const entries = Object.entries(attrs)
    .filter(
      ([key]) =>
        key.startsWith("punch:") &&
        key !== "punch:source-hash" &&
        key !== "punch:render-hash" &&
        key !== "punch:role"
    )
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));

  return computePunchHash(JSON.stringify(entries));
};

const formatNum = (value: number | undefined): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "0";
  }

  if (Object.is(value, -0) || value === 0) {
    return "0";
  }

  return String(Number(value.toFixed(6)));
};

const isLeafPositionedType = (type: NodeDocument["type"]) => {
  return (
    type === "text" || type === "shape" || type === "path" || type === "image"
  );
};

const shiftPlacement = (
  placement: LayerMaskDocument["placement"],
  dx: number,
  dy: number
): LayerMaskDocument["placement"] => {
  if (!placement || (dx === 0 && dy === 0)) {
    return placement;
  }

  return [
    placement[0] ?? 1,
    placement[1] ?? 0,
    placement[2] ?? 0,
    placement[3] ?? 1,
    (placement[4] ?? 0) + dx,
    (placement[5] ?? 0) + dy,
  ];
};

const serializeTransformAttrs = (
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

const stableJsonStringify = (value: unknown): string => {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJsonStringify(item)).join(",")}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(
      ([key, entryValue]) =>
        `${JSON.stringify(key)}:${stableJsonStringify(entryValue)}`
    );

  return `{${entries.join(",")}}`;
};

const serializeMaskAndEffectAttrs = (
  attrs: PunchSvgNodeAttributes,
  node: {
    clipped?: boolean;
    effects?: readonly EffectDocument[];
    mask?: LayerMaskDocument | null;
    vectorMask?: VectorMaskDocument | null;
  },
  offsetX: number,
  offsetY: number,
  maskHref?: string | null
) => {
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

const serializeWarpAttrs = (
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

export const serializeNodeToPunchAttributes = (
  node: NodeDocument,
  options: SerializeNodeAttributesOptions = {}
): PunchSvgNodeAttributes => {
  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  const attrs: PunchSvgNodeAttributes = {
    "punch:id": node.id,
    "punch:type": node.type,
  };

  if (node.visible === false) {
    attrs["punch:visible"] = "false";
  }

  const opacity = node.opacity ?? 1;
  if (opacity !== 1) {
    attrs["punch:opacity"] = formatNum(opacity);
  }

  const transformOffsetX = isLeafPositionedType(node.type) ? offsetX : 0;
  const transformOffsetY = isLeafPositionedType(node.type) ? offsetY : 0;

  switch (node.type) {
    case "text": {
      serializeTransformAttrs(
        attrs,
        node.transform,
        transformOffsetX,
        transformOffsetY
      );
      attrs["punch:text"] = node.text;
      attrs["punch:font-family"] = node.font.family;
      attrs["punch:font-full-name"] = node.font.fullName;
      attrs["punch:font-postscript-name"] = node.font.postscriptName;
      attrs["punch:font-style"] = node.font.style;

      if (options.fontFile) {
        attrs["punch:font-file"] = options.fontFile;
      }

      attrs["punch:font-size"] = formatNum(node.fontSize);
      attrs["punch:tracking"] = formatNum(node.tracking);

      if (node.characterStyles && node.characterStyles.length > 0) {
        attrs["punch:character-styles"] = stableJsonStringify(
          node.characterStyles
        );
      }

      serializeWarpAttrs(attrs, node.warp);
      attrs["punch:appearance"] = stableJsonStringify(node.appearance);
      serializeMaskAndEffectAttrs(
        attrs,
        node,
        offsetX,
        offsetY,
        options.maskHref
      );
      break;
    }

    case "shape": {
      serializeTransformAttrs(
        attrs,
        node.transform,
        transformOffsetX,
        transformOffsetY
      );
      attrs["punch:shape"] = node.shape;
      attrs["punch:width"] = formatNum(node.width);
      attrs["punch:height"] = formatNum(node.height);

      if (node.cornerRadius !== undefined) {
        attrs["punch:corner-radius"] = formatNum(node.cornerRadius);
      }

      if (node.cornerRadii !== undefined) {
        attrs["punch:corner-radii"] = stableJsonStringify(node.cornerRadii);
      }

      if (node.points !== undefined) {
        attrs["punch:points"] = stableJsonStringify(node.points);
      }

      attrs["punch:appearance"] = stableJsonStringify(node.appearance);
      serializeMaskAndEffectAttrs(
        attrs,
        node,
        offsetX,
        offsetY,
        options.maskHref
      );
      break;
    }

    case "path": {
      serializeTransformAttrs(
        attrs,
        node.transform,
        transformOffsetX,
        transformOffsetY
      );
      attrs["punch:fill-rule"] = node.fillRule;
      attrs["punch:contours"] = stableJsonStringify(node.contours);
      attrs["punch:appearance"] = stableJsonStringify(node.appearance);
      serializeMaskAndEffectAttrs(
        attrs,
        node,
        offsetX,
        offsetY,
        options.maskHref
      );
      break;
    }

    case "vector": {
      serializeTransformAttrs(attrs, node.transform, 0, 0);
      attrs["punch:name"] = node.name;

      if (node.pathComposition !== undefined) {
        attrs["punch:path-composition"] = node.pathComposition;
      }

      if (node.compoundWrapper) {
        attrs["punch:compound-wrapper"] = "true";
      }

      serializeMaskAndEffectAttrs(
        attrs,
        node,
        offsetX,
        offsetY,
        options.maskHref
      );
      break;
    }

    case "image": {
      serializeTransformAttrs(
        attrs,
        node.transform,
        transformOffsetX,
        transformOffsetY
      );
      attrs["punch:name"] = node.name;
      attrs["punch:asset-id"] = node.assetId;
      attrs["punch:width"] = formatNum(node.width);
      attrs["punch:height"] = formatNum(node.height);

      if (node.mimeType) {
        attrs["punch:mime-type"] = node.mimeType;
      }

      if (node.pixelWidth !== undefined) {
        attrs["punch:pixel-width"] = formatNum(node.pixelWidth);
      }

      if (node.pixelHeight !== undefined) {
        attrs["punch:pixel-height"] = formatNum(node.pixelHeight);
      }

      if (node.baseX !== undefined) {
        attrs["punch:base-x"] = formatNum(node.baseX);
      }

      if (node.baseY !== undefined) {
        attrs["punch:base-y"] = formatNum(node.baseY);
      }

      if (node.baseWidth !== undefined) {
        attrs["punch:base-width"] = formatNum(node.baseWidth);
      }

      if (node.baseHeight !== undefined) {
        attrs["punch:base-height"] = formatNum(node.baseHeight);
      }

      if (node.writableX !== undefined) {
        attrs["punch:writable-x"] = formatNum(node.writableX);
      }

      if (node.writableY !== undefined) {
        attrs["punch:writable-y"] = formatNum(node.writableY);
      }

      if (node.writableWidth !== undefined) {
        attrs["punch:writable-width"] = formatNum(node.writableWidth);
      }

      if (node.writableHeight !== undefined) {
        attrs["punch:writable-height"] = formatNum(node.writableHeight);
      }

      const channels = options.selectionChannels ?? node.selectionChannels;
      if (channels && channels.length > 0) {
        attrs["punch:selection-channels"] = stableJsonStringify(channels);
      }

      serializeMaskAndEffectAttrs(
        attrs,
        node,
        offsetX,
        offsetY,
        options.maskHref
      );
      break;
    }

    case "group": {
      serializeTransformAttrs(attrs, node.transform, 0, 0);
      attrs["punch:name"] = node.name;
      serializeMaskAndEffectAttrs(
        attrs,
        node,
        offsetX,
        offsetY,
        options.maskHref
      );
      break;
    }

    case "empty": {
      attrs["punch:name"] = node.name;
      break;
    }

    case "artboard": {
      serializeTransformAttrs(attrs, node.transform, offsetX, offsetY);
      attrs["punch:name"] = node.name;
      attrs["punch:width"] = formatNum(node.width);
      attrs["punch:height"] = formatNum(node.height);
      attrs["punch:background"] = node.background ?? "none";

      if (node.locked) {
        attrs["punch:locked"] = "true";
      }

      const channels = options.selectionChannels ?? node.selectionChannels;
      if (channels && channels.length > 0) {
        attrs["punch:selection-channels"] = stableJsonStringify(channels);
      }
      break;
    }
  }

  return attrs;
};

const parseNumber = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseOptionalNumber = (value: string | undefined): number | undefined => {
  if (value === undefined || value === "") {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const parseBoolean = (
  value: string | undefined,
  fallback: boolean
): boolean => {
  if (value === undefined) {
    return fallback;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return fallback;
};

const parseJson = <T>(value: string | undefined): T | undefined => {
  if (!value) {
    return undefined;
  }

  return JSON.parse(value) as T;
};

const parseTransformAttrs = (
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

const parseWarpAttrs = (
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

const parseMaskAndEffectAttrs = (
  attrs: Readonly<Record<string, string>>,
  offsetX: number,
  offsetY: number,
  maskHref?: string | null
) => {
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
    ...(clipped !== undefined ? { clipped } : {}),
    ...(effects !== undefined ? { effects } : {}),
    ...(mask !== undefined ? { mask } : {}),
    ...(vectorMask !== undefined ? { vectorMask } : {}),
  };
};

const DEFAULT_APPEARANCE: AppearanceDocument = {
  fills: [
    {
      enabled: true,
      id: "fill-default",
      opacity: 1,
      paint: { color: "#000000", kind: "solid" },
    },
  ],
  strokes: [],
};

export interface HydratedPunchNodeResult {
  fontFile: string | null;
  node: NodeDocument;
  renderHash: string | null;
  sourceHash: string | null;
  sourceHashMatches: boolean;
}

export const hydrateNodeFromPunchAttributes = (
  attrs: Readonly<Record<string, string>>,
  options: HydrateNodeAttributesOptions
): HydratedPunchNodeResult => {
  const type = attrs["punch:type"] as NodeDocument["type"];
  const id =
    attrs["punch:id"] || `node-${computePunchHash(JSON.stringify(attrs))}`;
  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  const base = {
    id,
    opacity: Math.min(1, Math.max(0, parseNumber(attrs["punch:opacity"], 1))),
    parentId: options.parentId,
    visible: parseBoolean(attrs["punch:visible"], true),
  };

  const storedSourceHash = attrs["punch:source-hash"] ?? null;
  const storedRenderHash = attrs["punch:render-hash"] ?? null;
  const computedSourceHash = computeNodeSourceHash(attrs);
  const sourceHashMatches =
    storedSourceHash === null || storedSourceHash === computedSourceHash;
  const fontFile = attrs["punch:font-file"] ?? null;

  const transformOffsetX = isLeafPositionedType(type) ? offsetX : 0;
  const transformOffsetY = isLeafPositionedType(type) ? offsetY : 0;

  let rawNode: NodeDocument;

  switch (type) {
    case "text": {
      const family = attrs["punch:font-family"] || "Source Sans Pro";
      const style = attrs["punch:font-style"] || "Regular";
      const fullName =
        attrs["punch:font-full-name"] || `${family} ${style}`.trim();
      const postscriptName =
        attrs["punch:font-postscript-name"] || fullName.replace(/\s+/g, "");
      const font: LocalFontDocument = {
        family,
        fullName,
        postscriptName,
        style,
      };
      const characterStyles = parseJson<TextNodeDocument["characterStyles"]>(
        attrs["punch:character-styles"]
      );
      const appearance =
        parseJson<AppearanceDocument>(attrs["punch:appearance"]) ??
        DEFAULT_APPEARANCE;

      rawNode = {
        ...base,
        ...parseMaskAndEffectAttrs(attrs, offsetX, offsetY, options.maskHref),
        appearance,
        ...(characterStyles && characterStyles.length > 0
          ? { characterStyles }
          : {}),
        font,
        fontSize: parseNumber(attrs["punch:font-size"], 72),
        text: attrs["punch:text"] ?? "",
        tracking: parseNumber(attrs["punch:tracking"], 0),
        transform: parseTransformAttrs(
          attrs,
          transformOffsetX,
          transformOffsetY
        ),
        type: "text",
        warp: parseWarpAttrs(attrs),
      } satisfies TextNodeDocument;
      break;
    }

    case "shape": {
      const appearance =
        parseJson<AppearanceDocument>(attrs["punch:appearance"]) ??
        DEFAULT_APPEARANCE;
      const cornerRadius = parseOptionalNumber(attrs["punch:corner-radius"]);
      const cornerRadii = parseJson<number[]>(attrs["punch:corner-radii"]);
      const points = parseJson<ShapeNodeDocument["points"]>(
        attrs["punch:points"]
      );

      rawNode = {
        ...base,
        ...parseMaskAndEffectAttrs(attrs, offsetX, offsetY, options.maskHref),
        appearance,
        ...(cornerRadii !== undefined ? { cornerRadii } : {}),
        ...(cornerRadius !== undefined ? { cornerRadius } : {}),
        height: parseNumber(attrs["punch:height"], 100),
        ...(points !== undefined ? { points } : {}),
        shape: (attrs["punch:shape"] || "polygon") as ShapeKindDocument,
        transform: parseTransformAttrs(
          attrs,
          transformOffsetX,
          transformOffsetY
        ),
        type: "shape",
        width: parseNumber(attrs["punch:width"], 100),
      } satisfies ShapeNodeDocument;
      break;
    }

    case "path": {
      const appearance =
        parseJson<AppearanceDocument>(attrs["punch:appearance"]) ??
        DEFAULT_APPEARANCE;
      const contours = parseJson<PathNodeDocument["contours"]>(
        attrs["punch:contours"]
      );

      if (!contours || contours.length === 0) {
        throw new Error(`Path node ${id} is missing punch:contours.`);
      }

      rawNode = {
        ...base,
        ...parseMaskAndEffectAttrs(attrs, offsetX, offsetY, options.maskHref),
        appearance,
        contours,
        fillRule: (attrs["punch:fill-rule"] === "evenodd"
          ? "evenodd"
          : "nonzero") as PathNodeDocument["fillRule"],
        transform: parseTransformAttrs(
          attrs,
          transformOffsetX,
          transformOffsetY
        ),
        type: "path",
      } satisfies PathNodeDocument;
      break;
    }

    case "vector": {
      const pathComposition = attrs[
        "punch:path-composition"
      ] as VectorNodeDocument["pathComposition"];
      const compoundWrapper = parseBoolean(
        attrs["punch:compound-wrapper"],
        false
      )
        ? true
        : undefined;

      rawNode = {
        ...base,
        ...parseMaskAndEffectAttrs(attrs, offsetX, offsetY, options.maskHref),
        ...(compoundWrapper !== undefined ? { compoundWrapper } : {}),
        name: attrs["punch:name"] || "Vector",
        ...(pathComposition !== undefined ? { pathComposition } : {}),
        transform: parseTransformAttrs(attrs, 0, 0),
        type: "vector",
      } satisfies VectorNodeDocument;
      break;
    }

    case "image": {
      const baseX = parseOptionalNumber(attrs["punch:base-x"]);
      const baseY = parseOptionalNumber(attrs["punch:base-y"]);
      const baseWidth = parseOptionalNumber(attrs["punch:base-width"]);
      const baseHeight = parseOptionalNumber(attrs["punch:base-height"]);
      const pixelWidth = parseOptionalNumber(attrs["punch:pixel-width"]);
      const pixelHeight = parseOptionalNumber(attrs["punch:pixel-height"]);
      const writableX = parseOptionalNumber(attrs["punch:writable-x"]);
      const writableY = parseOptionalNumber(attrs["punch:writable-y"]);
      const writableWidth = parseOptionalNumber(attrs["punch:writable-width"]);
      const writableHeight = parseOptionalNumber(
        attrs["punch:writable-height"]
      );
      const mimeType = attrs["punch:mime-type"] as
        | ImageMimeTypeDocument
        | undefined;
      const selectionChannels = parseJson<
        ImageNodeDocument["selectionChannels"]
      >(attrs["punch:selection-channels"]);

      rawNode = {
        ...base,
        ...parseMaskAndEffectAttrs(attrs, offsetX, offsetY, options.maskHref),
        assetId: attrs["punch:asset-id"] || `asset:${id}`,
        ...(baseHeight !== undefined ? { baseHeight } : {}),
        ...(baseWidth !== undefined ? { baseWidth } : {}),
        ...(baseX !== undefined ? { baseX } : {}),
        ...(baseY !== undefined ? { baseY } : {}),
        height: parseNumber(attrs["punch:height"], 100),
        ...(mimeType ? { mimeType } : {}),
        name: attrs["punch:name"] || "Image",
        ...(pixelHeight !== undefined ? { pixelHeight } : {}),
        ...(pixelWidth !== undefined ? { pixelWidth } : {}),
        ...(selectionChannels && selectionChannels.length > 0
          ? { selectionChannels }
          : {}),
        ...(options.imageHref ? { src: options.imageHref } : {}),
        transform: parseTransformAttrs(
          attrs,
          transformOffsetX,
          transformOffsetY
        ),
        type: "image",
        width: parseNumber(attrs["punch:width"], 100),
        ...(writableHeight !== undefined ? { writableHeight } : {}),
        ...(writableWidth !== undefined ? { writableWidth } : {}),
        ...(writableX !== undefined ? { writableX } : {}),
        ...(writableY !== undefined ? { writableY } : {}),
      } satisfies ImageNodeDocument;
      break;
    }

    case "group": {
      rawNode = {
        ...base,
        ...parseMaskAndEffectAttrs(attrs, offsetX, offsetY, options.maskHref),
        name: attrs["punch:name"] || "Group",
        transform: parseTransformAttrs(attrs, 0, 0),
        type: "group",
      } satisfies GroupNodeDocument;
      break;
    }

    case "empty": {
      rawNode = {
        ...base,
        name: attrs["punch:name"] || "Layer",
        type: "empty",
      } satisfies EmptyNodeDocument;
      break;
    }

    case "artboard": {
      const rawBackground = attrs["punch:background"];
      const selectionChannels = parseJson<
        ArtboardNodeDocument["selectionChannels"]
      >(attrs["punch:selection-channels"]);

      rawNode = {
        ...base,
        background:
          !rawBackground || rawBackground === "none" ? null : rawBackground,
        height: parseNumber(attrs["punch:height"], 1000),
        locked: parseBoolean(attrs["punch:locked"], false),
        name: attrs["punch:name"] || "Frame",
        parentId: ROOT_PARENT_ID,
        ...(selectionChannels && selectionChannels.length > 0
          ? { selectionChannels }
          : {}),
        transform: parseTransformAttrs(attrs, offsetX, offsetY),
        type: "artboard",
        width: parseNumber(attrs["punch:width"], 1000),
      } satisfies ArtboardNodeDocument;
      break;
    }

    default:
      throw new Error(`Unsupported PunchPress SVG node type: ${String(type)}`);
  }

  return {
    fontFile,
    node: nodeSchema.parse(rawNode),
    renderHash: storedRenderHash,
    sourceHash: storedSourceHash,
    sourceHashMatches,
  };
};
