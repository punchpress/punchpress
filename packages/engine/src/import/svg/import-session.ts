import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import { getFontFaceKey, getFontFaceKeyId } from "@punchpress/punch-schema";
import paper from "paper/dist/paper-core.js";
import { createIssueReport } from "./import-report";
import type { SvgStyle } from "./resolve-styles";
import type { SvgImportLimits, SvgImportOptions } from "./svg-import-types";
import type { Matrix, Point } from "./svg-matrix";

// Where an element sits while importing: its transform into import space,
// computed style, layer parent, and a readable location for the report.
export interface ImportScope {
  matrix: Matrix;
  parentId: string;
  path: string;
  style: SvgStyle;
  viewport: { height: number; width: number };
}

// An engine node without its record envelope (`typeName`, `index`, `meta`),
// in paint order.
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

export const createImportSession = (
  root: Element,
  options: SvgImportOptions,
  limits: SvgImportLimits
) => {
  const previousScope = getActivePaperScope();
  const scope = new (paper as any).PaperScope();
  const project = new scope.Project(new scope.Size(1, 1));
  // Without a view, item changes never request an animation frame; paper's
  // headless frame fallback is a process-wide interval that never clears.
  project.view.remove();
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
    // True the first time a face is seen.
    addFont: (font: LocalFontDescriptor) => {
      const key = getFontFaceKeyId(getFontFaceKey(font));

      if (fonts.has(key)) {
        return false;
      }

      fonts.set(key, font);
      return true;
    },
    // A node's extent in import space, for centering and content fitting.
    coverPoints: (nodeId: string, points: readonly Point[]) => {
      extents.set(nodeId, points);
    },
    dispose: () => {
      project.remove();
      scope.remove();
      previousScope.activate();
    },
    elementsById: indexElementsById(root),
    // The box around `nodes`, or null when none of them has an extent.
    measure: (nodes: readonly NodeDraft[]) => {
      const box = {
        maxX: Number.NEGATIVE_INFINITY,
        maxY: Number.NEGATIVE_INFINITY,
        minX: Number.POSITIVE_INFINITY,
        minY: Number.POSITIVE_INFINITY,
      };

      for (const node of nodes) {
        for (const { x, y } of extents.get(node.id) ?? []) {
          box.minX = Math.min(box.minX, x);
          box.minY = Math.min(box.minY, y);
          box.maxX = Math.max(box.maxX, x);
          box.maxY = Math.max(box.maxY, y);
        }
      }

      return Object.values(box).every(Number.isFinite) ? box : null;
    },
    fonts,
    images,
    nodes,
    options,
    paper: scope,
    report,
    // `<use>` can expand a small file past the element cap; stop there.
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

// Paper has no getter for its active scope, and creating a scope activates
// it. A throwaway tool records which scope was active so dispose can hand it
// back instead of leaving a removed scope global.
const getActivePaperScope = () => {
  const probe = new (paper as any).Tool();
  const active = probe._scope;
  probe.remove();
  return active;
};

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

// The report path of the element containing `element`, as importers build
// it while descending (`svg/defs`).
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
