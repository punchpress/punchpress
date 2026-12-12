import { Cursor02Icon as Cursor02DuotoneIcon } from "@hugeicons-pro/core-duotone-rounded";
import type { IconSvgElement } from "@hugeicons/react";

export const toSvgAttributeName = (name: string) => {
  return name.replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`);
};

export const escapeAttributeValue = (value: string) => {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
};

export const getIconTransform = (
  scale: number,
  rotateDegrees: number,
  scaleOrigin: "center" | "top-left"
) => {
  if (scale === 1 && rotateDegrees === 0) {
    return "";
  }

  const transforms: string[] = [];

  if (rotateDegrees !== 0) {
    transforms.push(`rotate(${rotateDegrees} 12 12)`);
  }

  if (scale !== 1) {
    if (scaleOrigin === "center") {
      const translate = 12 - 12 * scale;
      transforms.push(`translate(${translate} ${translate}) scale(${scale})`);
    } else {
      transforms.push(`scale(${scale})`);
    }
  }

  return transforms.join(" ");
};

const serializeSvgElement = (
  tagName: string,
  attributes: Record<string, string | number | undefined>
) => {
  const serializedAttributes = Object.entries(attributes)
    .filter(([name, value]) => name !== "opacity" && value !== undefined)
    .map(([name, value]) => {
      return `${toSvgAttributeName(name)}="${escapeAttributeValue(
        String(value)
      )}"`;
    })
    .join(" ");

  return `<${tagName} ${serializedAttributes} />`;
};

const serializeSolidIconLayer = (icon: IconSvgElement, color: string) => {
  return icon
    .map(([tagName, attributes]) => {
      const resolvedAttributes = Object.fromEntries(
        Object.entries(attributes).map(([name, value]) => {
          if (value === "currentColor") {
            return [name, color];
          }

          return [name, value];
        })
      );

      return serializeSvgElement(tagName, resolvedAttributes);
    })
    .join("");
};

export const serializeSolidHaloIcon = (
  icon: IconSvgElement,
  {
    fillColor,
    haloColor,
    haloScale,
  }: {
    fillColor: string;
    haloColor: string;
    haloScale: number;
  }
) => {
  const haloTransform = getIconTransform(haloScale, 0, "center");

  return [
    haloTransform ? `<g transform="${haloTransform}">` : "",
    serializeSolidIconLayer(icon, haloColor),
    haloTransform ? "</g>" : "",
    serializeSolidIconLayer(icon, fillColor),
  ].join("");
};

export const serializeSolidOutlineFilterIcon = (
  icon: IconSvgElement,
  {
    fillColor,
    outlineColor,
    outlineRadius,
  }: {
    fillColor: string;
    outlineColor: string;
    outlineRadius: number;
  }
) => {
  return [
    "<defs>",
    `<filter id="scale-cursor-outline" x="-8" y="-8" width="40" height="40" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">`,
    `<feMorphology in="SourceAlpha" operator="dilate" radius="${outlineRadius}" result="expanded" />`,
    '<feComposite in="expanded" in2="SourceAlpha" operator="out" result="outline" />',
    `<feFlood flood-color="${escapeAttributeValue(outlineColor)}" result="outline-color" />`,
    '<feComposite in="outline-color" in2="outline" operator="in" result="outline-fill" />',
    "<feMerge>",
    '<feMergeNode in="outline-fill" />',
    '<feMergeNode in="SourceGraphic" />',
    "</feMerge>",
    "</filter>",
    "</defs>",
    '<g filter="url(#scale-cursor-outline)">',
    serializeSolidIconLayer(icon, fillColor),
    "</g>",
  ].join("");
};

export const serializeSolidOutlineBlurIcon = (
  icon: IconSvgElement,
  {
    fillColor,
    outlineAlphaBoost,
    outlineColor,
    outlineRadius,
  }: {
    fillColor: string;
    outlineAlphaBoost: number;
    outlineColor: string;
    outlineRadius: number;
  }
) => {
  return [
    "<defs>",
    `<filter id="scale-cursor-outline" x="-8" y="-8" width="40" height="40" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">`,
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${outlineRadius}" result="blurred" />`,
    '<feComposite in="blurred" in2="SourceAlpha" operator="out" result="outline" />',
    '<feComponentTransfer in="outline" result="outline-strong">',
    `<feFuncA type="linear" slope="${outlineAlphaBoost}" intercept="0" />`,
    "</feComponentTransfer>",
    `<feFlood flood-color="${escapeAttributeValue(outlineColor)}" result="outline-color" />`,
    '<feComposite in="outline-color" in2="outline-strong" operator="in" result="outline-fill" />',
    "<feMerge>",
    '<feMergeNode in="outline-fill" />',
    '<feMergeNode in="SourceGraphic" />',
    "</feMerge>",
    "</filter>",
    "</defs>",
    '<g filter="url(#scale-cursor-outline)">',
    serializeSolidIconLayer(icon, fillColor),
    "</g>",
  ].join("");
};

export const serializeMoveCursorIcon = (
  icon: IconSvgElement,
  {
    decorationOutlineColor,
    decorationOutlineWidth,
    decorationStrokeColor,
    decorationStrokeWidth,
    fillColor,
    strokeColor,
  }: {
    decorationOutlineColor: string;
    decorationOutlineWidth: number;
    decorationStrokeColor: string;
    decorationStrokeWidth: number;
    fillColor: string;
    strokeColor: string;
  }
) => {
  return [...Cursor02DuotoneIcon, icon[2]]
    .flatMap(([tagName, attributes], index) => {
      if (tagName !== "path") {
        return [serializeSvgElement(tagName, attributes)];
      }

      if (index === 0) {
        return [
          serializeSvgElement(tagName, {
            ...attributes,
            fill: fillColor,
          }),
        ];
      }

      if (index === 1) {
        return [
          serializeSvgElement(tagName, {
            ...attributes,
            stroke: strokeColor,
          }),
        ];
      }

      if (index === 2) {
        return [
          serializeSvgElement(tagName, {
            ...attributes,
            stroke: decorationOutlineColor,
            strokeWidth: decorationOutlineWidth,
          }),
          serializeSvgElement(tagName, {
            ...attributes,
            stroke: decorationStrokeColor,
            strokeWidth: decorationStrokeWidth,
          }),
        ];
      }

      return [serializeSvgElement(tagName, attributes)];
    })
    .join("");
};
