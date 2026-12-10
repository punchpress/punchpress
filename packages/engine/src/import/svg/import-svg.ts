import {
  type AssetRecord,
  type NodeRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { getIndexBetween } from "@punchpress/store";
import { createId } from "../../nodes/text/model";
import { hashBytes } from "./image-bytes";
import { importChildren } from "./import-elements";
import {
  createImportSession,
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

  const content =
    options.target?.kind === "frame" && !hasIntrinsicSize(parsed.root)
      ? measureContent(parsed.root, options, limits)
      : null;
  const { rootId, session } = runImport(parsed.root, options, limits, content);

  const nodes = pruneEmptyGroups(session.nodes);

  if (nodes.length <= 1) {
    return createEmptyResult([
      ...session.report.issues,
      { kind: "invalid", message: "No importable SVG content found." },
    ]);
  }

  if (options.target?.kind === "point") {
    centerOn(nodes, session.bounds, options.target);
  }

  return {
    fonts: [...session.fonts.values()],
    issues: session.report.issues,
    records: {
      assets: await createAssets(session),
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
  const { bounds } = runImport(
    root,
    { ...options, target: undefined },
    limits,
    null
  ).session;

  return Number.isFinite(bounds.minX)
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
    name: session.options.name ?? "Imported SVG",
    opacity: style.opacity,
    parentId: target?.kind === "frame" ? target.frameId : ROOT_PARENT_ID,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    type: "group",
    visible: !isHidden(style),
  });
  importChildren(session, root, {
    matrix: multiply(placement, viewport.matrix),
    parentId: id,
    path: "svg",
    style,
    viewport: viewport.userSize,
  });

  return id;
};

// Drops groups that ended up with no children, innermost first.
const pruneEmptyGroups = (drafts: NodeDraft[]) => {
  let nodes = drafts;

  for (;;) {
    const parents = new Set(nodes.map((node) => node.parentId));
    const kept = nodes.filter(
      (node) => node.type !== "group" || parents.has(node.id)
    );

    if (kept.length === nodes.length) {
      return nodes;
    }

    nodes = kept;
  }
};

const centerOn = (
  nodes: NodeDraft[],
  bounds: ImportSession["bounds"],
  point: { x: number; y: number }
) => {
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

// Assets are keyed by a hash of their bytes, so repeated layers share one.
const createAssets = async (session: ImportSession) => {
  const assets = new Map<string, AssetRecord>();

  for (const image of session.images) {
    const id = `asset:${await hashBytes(image.bytes)}`;
    image.node.assetId = id;
    assets.set(id, {
      id,
      meta: {},
      props: {
        fileSize: image.bytes.length,
        h: image.pixelHeight,
        mimeType: image.mimeType,
        name: image.name,
        src: image.src,
        w: image.pixelWidth,
      },
      type: "image",
      typeName: "asset",
    });
  }

  return [...assets.values()];
};

const toNodeRecords = (nodes: NodeDraft[]) => {
  const lastIndex = new Map<string, string>();

  return nodes.map((node) => {
    const index = getIndexBetween(lastIndex.get(node.parentId) ?? null, null);
    lastIndex.set(node.parentId, index);
    return { ...node, index, meta: {}, typeName: "node" } as NodeRecord;
  });
};

const createEmptyResult = (issues: SvgImportIssue[]): SvgImportResult => ({
  fonts: [],
  issues,
  records: { assets: [], nodes: [] },
  rootId: null,
});
