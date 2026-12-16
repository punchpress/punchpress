import { DOMParser } from "@xmldom/xmldom";
import type { SvgImportLimits } from "./svg-import-types";

export const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export const DEFAULT_SVG_IMPORT_LIMITS: SvgImportLimits = {
  maxBytes: 64 * 1024 * 1024,
  maxDepth: 64,
  maxElements: 50_000,
};

const ENTITY_DECLARATION = /<!ENTITY/i;

export interface ParsedSvgTree {
  elementsById: Map<string, Element>;
  root: Element;
  styleElements: Element[];
}

export const parseSvgXml = (
  source: string,
  limits: SvgImportLimits
): { error: string } | ParsedSvgTree => {
  if (source.length > limits.maxBytes) {
    return { error: `SVG is larger than ${limits.maxBytes} bytes.` };
  }

  if (ENTITY_DECLARATION.test(source)) {
    return { error: "SVG declares XML entities, which are not allowed." };
  }

  let fatal: string | null = null;
  const document = new DOMParser({
    errorHandler: {
      error: () => undefined,
      fatalError: (message: string) => {
        fatal ??= message;
      },
      warning: () => undefined,
    },
  }).parseFromString(source.trim(), "image/svg+xml");
  const root = document?.documentElement as unknown as Element | null;

  if (fatal || !root || root.localName !== "svg") {
    return { error: fatal ? `Invalid SVG: ${fatal}` : "Invalid SVG document." };
  }

  return indexAndCheckTree(root, limits);
};

const indexAndCheckTree = (
  root: Element,
  limits: SvgImportLimits
): { error: string } | ParsedSvgTree => {
  let elements = 0;
  const elementsById = new Map<string, Element>();
  const styleElements: Element[] = [];
  const stack: [Element, number][] = [[root, 1]];

  while (stack.length > 0) {
    const [element, depth] = stack.pop() as [Element, number];
    elements += 1;

    if (elements > limits.maxElements) {
      return { error: `SVG has more than ${limits.maxElements} elements.` };
    }

    if (depth > limits.maxDepth) {
      return { error: `SVG nests deeper than ${limits.maxDepth} levels.` };
    }

    const id = element.getAttribute("id");
    if (id && !elementsById.has(id)) {
      elementsById.set(id, element);
    }

    if (element.localName === "style") {
      styleElements.push(element);
    }

    for (let node = element.lastChild; node; node = node.previousSibling) {
      if (node.nodeType === 1) {
        stack.push([node as Element, depth + 1]);
      }
    }
  }

  return { elementsById, root, styleElements };
};

export const getChildElements = (element: Element) => {
  const children: Element[] = [];

  for (let node = element.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === 1) {
      children.push(node as Element);
    }
  }

  return children;
};
