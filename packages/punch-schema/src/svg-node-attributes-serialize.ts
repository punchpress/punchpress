import type { NodeDocument } from "./schema";
import {
  formatNum,
  isLeafPositionedType,
  type PunchSvgNodeAttributes,
  type SerializeNodeAttributesOptions,
  stableJsonStringify,
} from "./svg-node-attribute-helpers";
import {
  serializeMaskAndEffectAttrs,
  serializeTransformAttrs,
  serializeWarpAttrs,
} from "./svg-node-attributes-serialize-helpers";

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
