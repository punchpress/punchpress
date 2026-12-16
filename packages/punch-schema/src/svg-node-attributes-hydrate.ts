import type { AppearanceDocument } from "./appearance-schema";
import { ROOT_PARENT_ID } from "./constants";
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
  type VectorNodeDocument,
} from "./schema";
import {
  computeNodeSourceHash,
  computePunchHash,
  DEFAULT_APPEARANCE,
  type HydratedPunchNodeResult,
  type HydrateNodeAttributesOptions,
  isLeafPositionedType,
  parseBoolean,
  parseJson,
  parseNumber,
  parseOptionalNumber,
} from "./svg-node-attribute-helpers";
import {
  parseLayerAttrs,
  parseMaskAndEffectAttrs,
  parseTransformAttrs,
  parseWarpAttrs,
} from "./svg-node-attributes-hydrate-helpers";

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
    ...parseLayerAttrs(attrs),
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
