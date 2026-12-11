import { computePunchHash } from "@punchpress/punch-schema";
import type { SvgElement } from "../../appearance/appearance-elements";

const VISUAL_TAGS = new Set([
  "circle",
  "ellipse",
  "g",
  "image",
  "line",
  "path",
  "polygon",
  "polyline",
  "rect",
  "svg",
  "text",
  "tspan",
  "use",
]);

const SKIPPED_TAGS = new Set(["defs", "desc", "metadata", "style", "title"]);

const SKIPPED_ROLES = new Set([
  "background",
  "layer-mask-image",
  "mask-asset-store",
  "vector-children",
]);

const VISUAL_ATTRS = [
  "cx",
  "cy",
  "d",
  "fill",
  "fill-opacity",
  "fill-rule",
  "height",
  "href",
  "opacity",
  "overflow",
  "points",
  "preserveAspectRatio",
  "r",
  "rx",
  "ry",
  "stroke",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke-width",
  "transform",
  "width",
  "x",
  "x1",
  "x2",
  "y",
  "y1",
  "y2",
] as const;

const WHITESPACE = /\s+/g;

const normalizeAttrValue = (value: string): string => {
  return value.trim().replace(WHITESPACE, " ");
};

type CanonicalNode = [string, Array<[string, string]>, CanonicalNode[]];

const canonicalizeSvgElements = (
  elements: readonly SvgElement[]
): CanonicalNode[] => {
  const result: CanonicalNode[] = [];

  for (const element of elements) {
    if (SKIPPED_TAGS.has(element.tag)) {
      continue;
    }

    const role = element.attributes["punch:role"];
    if (role && SKIPPED_ROLES.has(role)) {
      continue;
    }

    if (!VISUAL_TAGS.has(element.tag)) {
      continue;
    }

    const attrs: Array<[string, string]> = [];
    for (const key of VISUAL_ATTRS) {
      const value = element.attributes[key];
      if (value !== undefined && value !== "") {
        attrs.push([key, normalizeAttrValue(value)]);
      }
    }

    const children = element.children
      ? canonicalizeSvgElements(element.children)
      : [];

    result.push([element.tag, attrs, children]);
  }

  return result;
};

const canonicalizeDomElements = (parent: Element): CanonicalNode[] => {
  const result: CanonicalNode[] = [];

  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (child.nodeType !== 1) {
      continue;
    }

    const element = child as Element;
    const tag = element.localName || element.tagName;

    if (SKIPPED_TAGS.has(tag)) {
      continue;
    }

    const role = element.getAttribute("punch:role");
    if (role && SKIPPED_ROLES.has(role)) {
      continue;
    }

    if (!VISUAL_TAGS.has(tag)) {
      continue;
    }

    const attrs: Array<[string, string]> = [];
    for (const key of VISUAL_ATTRS) {
      const value =
        element.getAttribute(key) ??
        (key === "href" ? element.getAttribute("xlink:href") : null);
      if (value !== null && value !== "") {
        attrs.push([key, normalizeAttrValue(value)]);
      }
    }

    const children = canonicalizeDomElements(element);
    result.push([tag, attrs, children]);
  }

  return result;
};

export const computeRenderHashFromSvgElements = (
  elements: readonly SvgElement[]
): string => {
  return computePunchHash(JSON.stringify(canonicalizeSvgElements(elements)));
};

export const computeRenderHashFromDomElement = (element: Element): string => {
  return computePunchHash(JSON.stringify(canonicalizeDomElements(element)));
};
