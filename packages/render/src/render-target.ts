import {
  type ExportDocument,
  type ExportRegion,
  getNodeExportBounds,
} from "@punchpress/engine";
import type {
  ArtboardNodeDocument,
  NodeDocument,
  TextNodeDocument,
} from "@punchpress/punch-schema";
import { RenderTargetError } from "./render-errors";
import type { RenderTarget } from "./render-request";

// What the export draws: a frame's subtree cropped to a frame-relative box,
// or every node over a document-space box.
export type ResolvedTarget =
  | { kind: "frame"; frame: ArtboardNodeDocument; region: ExportRegion }
  | { kind: "region"; region: ExportRegion };

export const resolveRenderTarget = async (
  document: ExportDocument,
  target: RenderTarget,
  loadFont: (font: TextNodeDocument["font"]) => Promise<unknown>
): Promise<ResolvedTarget> => {
  if ("frame" in target) {
    const frame = findVisibleNode(
      document,
      target.frame,
      "artboard"
    ) as ArtboardNodeDocument;

    return {
      frame,
      kind: "frame",
      region: target.region
        ? assertRegion(target.region)
        : {
            height: frame.height,
            width: frame.width,
            x: 0,
            y: 0,
          },
    };
  }

  if ("region" in target) {
    return { kind: "region", region: assertRegion(target.region) };
  }

  const node = findVisibleNode(document, target.node);
  const bounds = await getNodeExportBounds(document, node.id, loadFont);

  if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
    throw new RenderTargetError(`Node ${target.node} has nothing to draw.`);
  }

  const region = snapToPixels(bounds);
  const frame =
    node.type === "artboard" ? node : findAncestorFrame(document, node);

  return frame?.type === "artboard"
    ? {
        frame,
        kind: "frame",
        region: {
          ...region,
          x: region.x - frame.transform.x,
          y: region.y - frame.transform.y,
        },
      }
    : { kind: "region", region };
};

// Whether a node is drawn by this target, for the missing-font check.
export const isNodeInTarget = (
  document: ExportDocument,
  target: ResolvedTarget,
  node: NodeDocument
) => {
  const nodeById = new Map(document.nodes.map((entry) => [entry.id, entry]));
  let current: NodeDocument | undefined = node;
  let insideFrame = target.kind === "region";

  while (current) {
    if (current.visible === false) {
      return false;
    }

    if (target.kind === "frame" && current.id === target.frame.id) {
      insideFrame = current.id !== node.id;
    }

    current = nodeById.get(current.parentId);
  }

  return insideFrame;
};

const assertRegion = (region: ExportRegion): ExportRegion => {
  if (!(
    [region.x, region.y, region.width, region.height].every(Number.isFinite) &&
    region.width > 0 &&
    region.height > 0
  )) {
    throw new RenderTargetError(
      `A region needs finite x and y and a positive width and height; got ${JSON.stringify(region)}.`
    );
  }

  return region;
};

const findVisibleNode = (
  document: ExportDocument,
  idOrName: string,
  type?: NodeDocument["type"]
) => {
  const node = findNode(document, idOrName, type);
  const nodeById = new Map(document.nodes.map((entry) => [entry.id, entry]));

  for (
    let current: NodeDocument | undefined = node;
    current;
    current = nodeById.get(current.parentId)
  ) {
    if (current.visible === false) {
      throw new RenderTargetError(`"${idOrName}" is hidden.`);
    }
  }

  return node;
};

const findNode = (
  document: ExportDocument,
  idOrName: string,
  type?: NodeDocument["type"]
) => {
  const candidates = document.nodes.filter(
    (node) => !type || node.type === type
  );
  const byId = candidates.find((node) => node.id === idOrName);

  if (byId) {
    return byId;
  }

  const byName = candidates.filter(
    (node) => "name" in node && node.name === idOrName
  );
  const label = type === "artboard" ? "frame" : "node";

  if (byName.length === 1) {
    return byName[0];
  }

  if (byName.length > 1) {
    throw new RenderTargetError(
      `More than one ${label} is named "${idOrName}": ${byName.map((node) => node.id).join(", ")}. Pass an id.`
    );
  }

  throw new RenderTargetError(`No ${label} has the id or name "${idOrName}".`);
};

const findAncestorFrame = (document: ExportDocument, node: NodeDocument) => {
  const nodeById = new Map(document.nodes.map((entry) => [entry.id, entry]));
  let parent = nodeById.get(node.parentId);

  while (parent && parent.type !== "artboard") {
    parent = nodeById.get(parent.parentId);
  }

  return (parent as ArtboardNodeDocument | undefined) ?? null;
};

// Out to whole units, ignoring float noise from rotation math.
const snapToPixels = (bounds: ExportRegion): ExportRegion => {
  const x = Math.floor(bounds.x + SNAP_EPSILON);
  const y = Math.floor(bounds.y + SNAP_EPSILON);

  return {
    height: Math.ceil(bounds.y + bounds.height - SNAP_EPSILON) - y,
    width: Math.ceil(bounds.x + bounds.width - SNAP_EPSILON) - x,
    x,
    y,
  };
};

const SNAP_EPSILON = 1e-6;
