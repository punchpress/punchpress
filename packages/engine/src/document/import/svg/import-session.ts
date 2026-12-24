import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import { getFontFaceKey, getFontFaceKeyId } from "@punchpress/punch-schema";
import paper from "paper/dist/paper-core.js";
import { getActivePaperScope } from "../../../active-paper-scope";
import { createIssueReport } from "./import-report";
import type { SvgStyle } from "./resolve-styles";
import type { SvgImportLimits, SvgImportOptions } from "./svg-import-types";
import type { Matrix, Point } from "./svg-matrix";

export interface ImportScope {
  matrix: Matrix;
  parentId: string;
  path: string;
  style: SvgStyle;
  viewport: { height: number; width: number };
}

export type NodeDraft = { id: string; parentId: string; type: string } & Record<
  string,
  unknown
>;

interface ImageDraft {
  bytes: Uint8Array;
  mimeType: "image/jpeg" | "image/png";
  name: string;
  node: NodeDraft;
  pixelHeight: number;
  pixelWidth: number;
  src: string;
}

interface SharedPaperContext {
  project: { activeLayer: { removeChildren(): void }; activate(): void };
  scope: { activate(): void } & Record<string, any>;
}

let sharedPaperContext: SharedPaperContext | null = null;
let sharedPaperInUse = false;

// WARNING: Keep both view.remove() calls. Under Bun, a Paper view starts an interval that never clears, so servers and tests never exit (2026-12).
const acquirePaperContext = () => {
  const previousScope = getActivePaperScope();

  if (!sharedPaperInUse) {
    if (!sharedPaperContext) {
      const scope = new (paper as any).PaperScope();
      const project = new scope.Project(new scope.Size(1, 1));
      project.view.remove();
      sharedPaperContext = { project, scope };
    }

    sharedPaperInUse = true;
    sharedPaperContext.scope.activate();
    sharedPaperContext.project.activate();
    const currentContext = sharedPaperContext;

    return {
      dispose: () => {
        currentContext.project.activeLayer.removeChildren();
        sharedPaperInUse = false;
        previousScope.activate();
      },
      scope: currentContext.scope,
    };
  }

  const scope = new (paper as any).PaperScope();
  const project = new scope.Project(new scope.Size(1, 1));
  project.view.remove();

  return {
    dispose: () => {
      project.remove();
      scope.remove();
      previousScope.activate();
    },
    scope,
  };
};

export const createImportSession = (
  root: Element,
  options: SvgImportOptions,
  limits: SvgImportLimits,
  precomputed?: {
    elementsById?: Map<string, Element>;
    measureOnly?: boolean;
  }
) => {
  const paperContext = acquirePaperContext();
  const nodes: NodeDraft[] = [];
  const images: ImageDraft[] = [];
  const fonts = new Map<string, LocalFontDescriptor>();
  const extents = new Map<string, readonly Point[]>();
  const report = createIssueReport();
  let remainingElements = limits.maxElements;

  return {
    activeUses: new Set<Element>(),
    addNode: (node: NodeDraft) => {
      nodes.push(node);
    },
    addFont: (font: LocalFontDescriptor) => {
      const key = getFontFaceKeyId(getFontFaceKey(font));

      if (fonts.has(key)) {
        return false;
      }

      fonts.set(key, font);
      return true;
    },
    coverPoints: (nodeId: string, points: readonly Point[]) => {
      extents.set(nodeId, points);
    },
    dispose: paperContext.dispose,
    elementsById: precomputed?.elementsById ?? indexElementsById(root),
    measure: (targetNodes: readonly NodeDraft[]) => {
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;

      for (const node of targetNodes) {
        const points = extents.get(node.id);
        if (!points) {
          continue;
        }
        for (const { x, y } of points) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }

      return Number.isFinite(minX) &&
        Number.isFinite(minY) &&
        Number.isFinite(maxX) &&
        Number.isFinite(maxY)
        ? { maxX, maxY, minX, minY }
        : null;
    },
    measureOnly: Boolean(precomputed?.measureOnly),
    fonts,
    images,
    nodes,
    options,
    paper: paperContext.scope,
    report,
    spendElement: () => {
      remainingElements -= 1;

      if (remainingElements === -1) {
        report.add({
          kind: "invalid",
          message: `SVG expands past ${limits.maxElements} elements; the rest was skipped.`,
        });
      }

      return remainingElements >= 0;
    },
  };
};

export type ImportSession = ReturnType<typeof createImportSession>;

const indexElementsById = (root: Element) => {
  const elements = new Map<string, Element>();
  for (const element of Array.from(root.getElementsByTagName("*"))) {
    const id = element.getAttribute("id");

    if (id && !elements.has(id)) {
      elements.set(id, element);
    }
  }

  return elements;
};

export const getElementName = (element: Element) => {
  for (const attribute of ["inkscape:label", "data-name", "id", "aria-label"]) {
    const value = element.getAttribute(attribute)?.trim();

    if (value) {
      return value;
    }
  }

  return null;
};

export const describeElement = (element: Element) => {
  const id = element.getAttribute("id");
  return id ? `${element.localName}#${id}` : element.localName;
};

export const getContainerPath = (element: Element) => {
  const names: string[] = [];

  for (
    let parent = element.parentNode as Element | null;
    parent?.parentNode && parent.parentNode.nodeType === 1;
    parent = parent.parentNode as Element
  ) {
    names.unshift(describeElement(parent));
  }

  return ["svg", ...names].join("/");
};

export const isHidden = (style: SvgStyle) => {
  return style.display === "none" || style.visibility !== "visible";
};
