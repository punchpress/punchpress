import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { createId } from "../../nodes/text/model";
import { importChildren } from "./import-elements";
import { buildRecords, toNodeRecords } from "./import-records";
import {
  createImportSession,
  getContainerPath,
  type ImportSession,
  isHidden,
  type NodeDraft,
} from "./import-session";
import { DEFAULT_SVG_IMPORT_LIMITS, parseSvgXml } from "./parse-xml";
import { ROOT_STYLE, resolveStyle } from "./resolve-styles";
import type {
  SvgImportIssue,
  SvgImportLimits,
  SvgImportOptions,
  SvgImportResult,
} from "./svg-import-types";
import { IDENTITY, type Matrix, multiply, translate } from "./svg-matrix";
import { roundValue } from "./svg-values";
import {
  fitBox,
  getViewport,
  hasIntrinsicSize,
  readViewBox,
} from "./svg-viewport";

interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

const DEFAULT_VIEWPORT = { height: 150, width: 300 };
const CSS_COMMENTS = /\/\*[\s\S]*?\*\//g;
const CSS_FONT_RULES = /@import\s[^;]*;|@font-face\s*\{[^}]*\}/gi;

// Turns SVG text into Punch Press records with no DOM: one top-level group
// holding groups, paths, text, and images, plus a report of everything that
// could not be represented exactly. Pure apart from asset hashing.
export const importSvg = async (
  source: string,
  options: SvgImportOptions = {}
): Promise<SvgImportResult> => {
  const limits = { ...DEFAULT_SVG_IMPORT_LIMITS, ...options.limits };
  const parsed = parseSvgXml(source, limits);

  if ("error" in parsed) {
    return createEmptyResult([{ kind: "invalid", message: parsed.error }]);
  }

  const { target } = options;
  const content =
    target?.kind === "frame" && !hasIntrinsicSize(parsed.root)
      ? measureContent(parsed.root, options, limits)
      : null;
  const { rootId, session } = runImport(parsed.root, options, limits, content);
  const { assets, nodes } = await buildRecords(
    session,
    target?.kind === "point"
      ? (kept) => centerOn(kept, session.measure(kept), target)
      : undefined
  );

  if (nodes.length <= 1) {
    return createEmptyResult([
      ...session.report.issues,
      { kind: "invalid", message: "No importable SVG content found." },
    ]);
  }

  return {
    fonts: [...session.fonts.values()],
    issues: session.report.issues,
    records: {
      assets,
      nodes: toNodeRecords(nodes),
    },
    rootId,
  };
};

const runImport = (
  root: Element,
  options: SvgImportOptions,
  limits: SvgImportLimits,
  content: Box | null
) => {
  const session = createImportSession(root, options, limits);

  try {
    return { rootId: importRoot(session, root, content), session };
  } finally {
    session.dispose();
  }
};

// A dry run with no target finds the extent of an SVG that has no size.
const measureContent = (
  root: Element,
  options: SvgImportOptions,
  limits: SvgImportLimits
): Box | null => {
  const { session } = runImport(
    root,
    { ...options, target: undefined },
    limits,
    null
  );
  const bounds = session.measure(session.nodes);

  return bounds
    ? {
        height: bounds.maxY - bounds.minY,
        width: bounds.maxX - bounds.minX,
        x: bounds.minX,
        y: bounds.minY,
      }
    : null;
};

// A frame target fits the SVG's viewport, or its drawn content when it has
// no size, into the frame bounds.
const importRoot = (
  session: ImportSession,
  root: Element,
  content: Box | null
) => {
  const { target } = session.options;
  const style = resolveStyle(root, ROOT_STYLE);
  // Root percentages resolve against the viewBox, the only size there is.
  const viewport = getViewport(root, readViewBox(root) ?? DEFAULT_VIEWPORT);
  const fitted = content ?? { x: 0, y: 0, ...viewport.size };
  const placement: Matrix =
    target?.kind === "frame"
      ? multiply(
          translate(target.bounds.x, target.bounds.y),
          fitBox(null, fitted, target.bounds, fitted)
        )
      : IDENTITY;
  const id = createId();

  session.addNode({
    id,
    name: session.options.name?.trim() || "Imported SVG",
    opacity: style.opacity,
    parentId: target?.kind === "frame" ? target.frameId : ROOT_PARENT_ID,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    type: "group",
    visible: !isHidden(style),
  });
  for (const sheet of Array.from(root.getElementsByTagName("style"))) {
    if (declaresOnlyFonts(sheet.textContent ?? "")) {
      continue;
    }

    session.report.count({
      element: "style",
      kind: "unsupported-element",
      path: getContainerPath(sheet),
    });
  }

  importChildren(session, root, {
    matrix: multiply(placement, viewport.matrix),
    parentId: id,
    path: "svg",
    style,
    viewport: viewport.userSize,
  });

  return id;
};

// Nano Banana 3 loads its fonts with `@import` rules. Font families already
// reach text nodes as font refs, so such a sheet loses nothing.
const declaresOnlyFonts = (css: string) =>
  css
    .replace(CSS_COMMENTS, "")
    .replace(CSS_FONT_RULES, "")
    .trim() === "";

const centerOn = (
  nodes: NodeDraft[],
  bounds: ReturnType<ImportSession["measure"]>,
  point: { x: number; y: number }
) => {
  if (!bounds) {
    return;
  }

  const dx = point.x - (bounds.minX + bounds.maxX) / 2;
  const dy = point.y - (bounds.minY + bounds.maxY) / 2;

  for (const node of nodes) {
    if (node.type !== "group") {
      const transform = node.transform as { x: number; y: number };
      node.transform = {
        ...transform,
        x: roundValue(transform.x + dx),
        y: roundValue(transform.y + dy),
      };
    }
  }
};

const createEmptyResult = (issues: SvgImportIssue[]): SvgImportResult => ({
  fonts: [],
  issues,
  records: { assets: [], nodes: [] },
  rootId: null,
});
