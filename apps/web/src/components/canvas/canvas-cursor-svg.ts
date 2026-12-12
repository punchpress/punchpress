import type { IconSvgElement } from "@hugeicons/react";
import type { CursorIconStyle } from "./canvas-cursor-configs";
import {
  escapeAttributeValue,
  getIconTransform,
  serializeMoveCursorIcon,
  serializeSolidHaloIcon,
  serializeSolidOutlineBlurIcon,
  serializeSolidOutlineFilterIcon,
  toSvgAttributeName,
} from "./canvas-cursor-svg-styles";

interface CursorSvgOptions {
  fallback: string;
  fillColor: string;
  hotspot: { x: number; y: number };
  iconStyle: CursorIconStyle;
  moveDecoration?: {
    outlineColor: string;
    outlineWidth: number;
    strokeColor: string;
    strokeWidth: number;
  };
  outlineAlphaBoost: number;
  outlineColor: string;
  outlineScale: number;
  outlineWidth: number;
  rotateDegrees: number;
  scale: number;
  scaleOrigin: "center" | "top-left";
  size: number;
  strokeColor: string;
}

const serializeIcon = (
  icon: IconSvgElement,
  {
    fillColor,
    iconStyle,
    moveDecoration,
    outlineAlphaBoost,
    outlineColor,
    outlineScale,
    outlineWidth,
    strokeColor,
  }: Omit<
    CursorSvgOptions,
    "fallback" | "hotspot" | "rotateDegrees" | "scale" | "scaleOrigin" | "size"
  >
) => {
  if (iconStyle === "move" && moveDecoration) {
    return serializeMoveCursorIcon(icon, {
      decorationOutlineColor: moveDecoration.outlineColor,
      decorationOutlineWidth: moveDecoration.outlineWidth,
      decorationStrokeColor: moveDecoration.strokeColor,
      decorationStrokeWidth: moveDecoration.strokeWidth,
      fillColor,
      strokeColor,
    });
  }

  if (iconStyle === "solid-halo") {
    return serializeSolidHaloIcon(icon, {
      fillColor,
      haloColor: outlineColor,
      haloScale: outlineScale,
    });
  }

  if (iconStyle === "solid-outline-filter") {
    return serializeSolidOutlineFilterIcon(icon, {
      fillColor,
      outlineColor,
      outlineRadius: outlineScale,
    });
  }

  if (iconStyle === "solid-outline-blur") {
    return serializeSolidOutlineBlurIcon(icon, {
      fillColor,
      outlineAlphaBoost,
      outlineColor,
      outlineRadius: outlineScale,
    });
  }

  return icon
    .map(([tagName, attributes]) => {
      const isSecondaryPath =
        iconStyle === "duotone" && attributes.opacity !== undefined;
      const serializedAttributes = Object.entries(attributes)
        .map(([name, value]) => {
          if (isSecondaryPath && name === "opacity") {
            return null;
          }

          let resolvedValue = value;

          if (value === "currentColor") {
            if (iconStyle === "solid" || isSecondaryPath) {
              resolvedValue = fillColor;
            } else {
              resolvedValue = strokeColor;
            }
          }

          return `${toSvgAttributeName(name)}="${escapeAttributeValue(
            String(resolvedValue)
          )}"`;
        })
        .filter(Boolean);

      if (iconStyle === "solid" && tagName === "path" && outlineColor) {
        serializedAttributes.push(
          `stroke="${escapeAttributeValue(outlineColor)}"`,
          `stroke-width="${outlineWidth}"`,
          'stroke-linejoin="round"',
          'paint-order="stroke fill"'
        );
      }

      return `<${tagName} ${serializedAttributes.join(" ")} />`;
    })
    .join("");
};

export const createCanvasCursor = (
  icon: IconSvgElement,
  {
    fallback,
    fillColor,
    hotspot,
    iconStyle,
    moveDecoration,
    outlineAlphaBoost,
    outlineColor,
    outlineScale,
    outlineWidth,
    rotateDegrees,
    scale,
    scaleOrigin,
    size,
    strokeColor,
  }: CursorSvgOptions
) => {
  const transform = getIconTransform(scale, rotateDegrees, scaleOrigin);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">`,
    transform ? `<g transform="${transform}">` : "",
    serializeIcon(icon, {
      fillColor,
      iconStyle,
      moveDecoration,
      outlineAlphaBoost,
      outlineColor,
      outlineScale,
      outlineWidth,
      strokeColor,
    }),
    transform ? "</g>" : "",
    "</svg>",
  ].join("");
  const dataUri = `data:image/svg+xml,${encodeURIComponent(svg)}`;

  return `url("${dataUri}") ${hotspot.x} ${hotspot.y}, ${fallback}`;
};
