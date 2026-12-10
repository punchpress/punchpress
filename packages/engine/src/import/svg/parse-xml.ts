import { DOMParser } from "@xmldom/xmldom";
import type { SvgImportLimits } from "./svg-import-types";

export const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export const DEFAULT_SVG_IMPORT_LIMITS: SvgImportLimits = {
  maxBytes: 64 * 1024 * 1024,
  maxDepth: 64,
  maxElements: 50_000,
};

const ENTITY_DECLARATION = /<!ENTITY/i;

// Parses SVG text without a DOM. Entity declarations are refused outright so
// nested expansion (billion laughs) never runs; xmldom resolves no external
// entities. Recoverable errors (an undefined `&nbsp;`) keep the document;
// only fatal ones reject it.
export const parseSvgXml = (
  source: string,
  limits: SvgImportLimits
): { error: string } | { root: Element } => {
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

  const sizeError = checkTreeSize(root, limits);

  return sizeError ? { error: sizeError } : { root };
};

const checkTreeSize = (root: Element, limits: SvgImportLimits) => {
  let elements = 0;
  const stack: [Element, number][] = [[root, 1]];

  while (stack.length > 0) {
    const [element, depth] = stack.pop() as [Element, number];
    elements += 1;

    if (elements > limits.maxElements) {
      return `SVG has more than ${limits.maxElements} elements.`;
    }

    if (depth > limits.maxDepth) {
      return `SVG nests deeper than ${limits.maxDepth} levels.`;
    }

    for (const child of getChildElements(element)) {
      stack.push([child, depth + 1]);
    }
  }

  return null;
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
