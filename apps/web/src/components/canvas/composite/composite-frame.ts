import {
  type CompositeNode,
  type CompositePlan,
  type CompositeUnit,
  getCompositePlan,
} from "@punchpress/engine";
import { getCachedHostRect } from "../canvas-client-point";
import { type CompositeLayers, reset } from "./composite-layers";
import { getMaxScale, toDomMatrix } from "./composite-matrix";
import { paintUnit } from "./composite-painter";
import { getCompositeSources } from "./composite-sources";

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

// One painted state of a composite canvas: where it sits and how document
// space maps onto its pixels. A repaint with the same key may repaint only
// dirty rects.
export interface CompositeFrame {
  key: string;
  rect: Rect;
  view: DOMMatrix;
}

const INK_PAD = 2;
// Device pixels of paint reach past the region, at most: 3σ of a feather
// about a third of a large viewport wide, bounded so scratch layers stay
// allocatable at extreme zoom.
const MAX_REACH = 2048;

// Sizes the canvas to the unit's ink on screen (the whole viewport while a
// drag preview moves part of it) at device resolution, then paints all of
// it, or only `dirty` (document rects) when the frame has not moved.
export const paintComposite = ({
  canvas,
  dirty,
  editor,
  layers,
  plan,
  previous,
}: {
  canvas: HTMLCanvasElement;
  dirty: Rect[] | null;
  editor;
  layers: CompositeLayers;
  plan: CompositePlan;
  previous: CompositeFrame | null;
}): CompositeFrame | null => {
  const host = editor.hostRef as HTMLElement | null;
  const viewer = editor.viewerRef;
  const context = canvas.getContext("2d");

  if (!(host && viewer && context && editor.zoom > 0)) {
    return null;
  }

  const hostRect = getCachedHostRect(host);
  const devicePixelRatio = window.devicePixelRatio || 1;
  const scale = editor.zoom * devicePixelRatio;
  const camera = new DOMMatrix()
    .scale(scale)
    .translate(-viewer.getScrollLeft(), -viewer.getScrollTop());
  const preview = getPreview(editor, plan.unit);
  const unit = preview?.unit ?? plan.unit;
  const rect = getDeviceRect(camera, preview ? null : plan.ink, {
    height: Math.round(hostRect.height * devicePixelRatio),
    width: Math.round(hostRect.width * devicePixelRatio),
  });

  if (!rect) {
    canvas.style.display = "none";
    return null;
  }

  const view = new DOMMatrix().translate(-rect.x, -rect.y).multiply(camera);
  const frame = {
    key: [rect.x, rect.y, rect.width, rect.height, camera.toString()].join(),
    rect,
    view,
  };
  const previewScale = preview?.matrix ? getMaxScale(preview.matrix) : 1;
  const reach = Math.min(
    Math.ceil(getPaintReach(unit) * scale * previewScale) + INK_PAD,
    MAX_REACH
  );
  const scene = {
    devicePixelRatio,
    layers,
    preview: (id: string) =>
      preview?.matrix && preview.ids.has(id) ? preview.matrix : null,
    sources: getCompositeSources(editor),
    view,
  };

  if (previous?.key === frame.key && dirty && !preview) {
    const region = getDirtyRegion(dirty, view, reach, rect);

    if (region) {
      paintRegion(context, unit, scene, region, reach);
    }

    return frame;
  }

  if (canvas.width !== rect.width || canvas.height !== rect.height) {
    canvas.width = rect.width;
    canvas.height = rect.height;
  }

  const origin = camera.inverse().transformPoint({ x: rect.x, y: rect.y });

  canvas.style.display = "block";
  canvas.style.left = `${origin.x}px`;
  canvas.style.top = `${origin.y}px`;
  canvas.style.width = `${rect.width / scale}px`;
  canvas.style.height = `${rect.height / scale}px`;
  paintRegion(
    context,
    unit,
    scene,
    { height: rect.height, width: rect.width, x: 0, y: 0 },
    reach
  );

  return frame;
};

// Paints `region` of the canvas from layers grown by `reach` on every side,
// so blurs, feathers, and shadows from just outside land correctly inside.
const paintRegion = (
  context: CanvasRenderingContext2D,
  unit: CompositeUnit,
  scene: Parameters<typeof paintUnit>[2],
  region: Rect,
  reach: number
) => {
  const { layers } = scene;
  const padded = {
    height: region.height + reach * 2,
    width: region.width + reach * 2,
    x: region.x - reach,
    y: region.y - reach,
  };

  layers.resize(padded.width, padded.height);

  const output = layers.acquire();

  paintUnit(
    output.context,
    unit,
    {
      ...scene,
      view: new DOMMatrix()
        .translate(-padded.x, -padded.y)
        .multiply(scene.view),
    },
    new DOMMatrix()
  );
  reset(context);
  context.clearRect(region.x, region.y, region.width, region.height);
  context.drawImage(
    output.canvas,
    reach,
    reach,
    region.width,
    region.height,
    region.x,
    region.y,
    region.width,
    region.height
  );
  layers.release(output);
};

// Whole device pixels covering `ink` (padded for antialiasing), within the
// viewport; the whole viewport without ink.
const getDeviceRect = (
  camera: DOMMatrix,
  ink: CompositePlan["ink"],
  viewport: { height: number; width: number }
): Rect | null => {
  let minX = 0;
  let minY = 0;
  let maxX = viewport.width;
  let maxY = viewport.height;

  if (ink) {
    const start = camera.transformPoint({ x: ink.minX, y: ink.minY });
    const end = camera.transformPoint({ x: ink.maxX, y: ink.maxY });

    minX = Math.max(minX, Math.floor(start.x) - INK_PAD);
    minY = Math.max(minY, Math.floor(start.y) - INK_PAD);
    maxX = Math.min(maxX, Math.ceil(end.x) + INK_PAD);
    maxY = Math.min(maxY, Math.ceil(end.y) + INK_PAD);
  }

  return maxX > minX && maxY > minY
    ? { height: maxY - minY, width: maxX - minX, x: minX, y: minY }
    : null;
};

// The canvas pixels the dirty document rects can change: their device
// bounds grown by the paint reach, within the canvas.
const getDirtyRegion = (
  dirty: Rect[],
  view: DOMMatrix,
  reach: number,
  canvas: Rect
): Rect | null => {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const rect of dirty) {
    for (const [x, y] of [
      [rect.x, rect.y],
      [rect.x + rect.width, rect.y],
      [rect.x, rect.y + rect.height],
      [rect.x + rect.width, rect.y + rect.height],
    ]) {
      const point = view.transformPoint({ x, y });

      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }

  const x = Math.max(0, Math.floor(minX) - reach);
  const y = Math.max(0, Math.floor(minY) - reach);
  const right = Math.min(canvas.width, Math.ceil(maxX) + reach);
  const bottom = Math.min(canvas.height, Math.ceil(maxY) + reach);

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
};

// How far (document units) a pixel's paint can spread: feather blurs
// (3σ = 1.5 · feather) in their mask's space and shadow offsets plus blur in
// the owner's content space, each scaled into the document.
const getPaintReach = (unit: CompositeUnit): number =>
  Math.max(0, ...getUnitNodes(unit).map(getNodeReach));

const getNodeReach = (node: CompositeNode): number => {
  const layer = node.mask?.layer;
  const vector = node.mask?.vector;
  const feather = Math.max(
    layer?.kind === "pixels" && node.maskMatrix
      ? layer.feather * getMaxScale(toDomMatrix(node.maskMatrix))
      : 0,
    vector && node.vectorMaskMatrix
      ? vector.feather * getMaxScale(toDomMatrix(node.vectorMaskMatrix))
      : 0
  );
  const shadow =
    getMaxScale(toDomMatrix(node.matrix)) *
    Math.max(
      0,
      ...node.effects.map(
        (effect) => Math.abs(effect.x) + Math.abs(effect.y) + effect.blur * 1.5
      )
    );
  const children =
    node.content.kind === "group"
      ? Math.max(0, ...node.content.units.map(getPaintReach))
      : 0;

  return Math.max(feather * 1.5, shadow, children);
};

export const getUnitNodes = (unit: CompositeUnit): CompositeNode[] =>
  unit.kind === "node" ? [unit.node] : [unit.base, ...unit.clipped];

// The drag preview moving any node of the unit: a document matrix for
// move, rotate, and anchor scale; for a single-node frame resize, the unit
// rebuilt as the resize would commit it.
const getPreview = (editor, unit: CompositeUnit) => {
  const preview = editor.selectionDragPreview;

  if (!preview) {
    return null;
  }

  const unitIds = new Set(getUnitNodeIds(unit));
  const moving = getPreviewNodeIds(preview).filter((nodeId) =>
    unitIds.has(nodeId)
  );

  if (moving.length === 0) {
    return null;
  }

  const nodeUpdate = preview.resize?.nodeUpdate;

  if (nodeUpdate && preview.nodeIds?.length === 1) {
    const resized = getCompositePlan(editor, getUnitNodes(unit)[0].id, {
      nodeId: preview.nodeIds[0],
      nodeUpdate,
    });

    return resized
      ? { ids: new Set(moving), matrix: null, unit: resized.unit }
      : null;
  }

  const matrix = getPreviewMatrix(preview);
  const ids = new Set(moving);

  // Nodes under a moving node in this unit take its matrix as they paint.
  return matrix
    ? {
        ids: new Set(
          moving.filter((nodeId) => !hasAncestorIn(editor, nodeId, ids))
        ),
        matrix,
        unit: null,
      }
    : null;
};

// Resizing a group scales each of its leaves in place (no group transform
// carries them), so a resize preview moves every node it changes.
const getPreviewNodeIds = (preview): string[] => [
  ...(preview.nodeIds ?? []),
  ...(preview.resize ? (preview.effectiveNodeIdSet ?? []) : []),
];

const getUnitNodeIds = (unit: CompositeUnit): string[] =>
  getUnitNodes(unit).flatMap((node) => [
    node.id,
    ...(node.content.kind === "group"
      ? node.content.units.flatMap(getUnitNodeIds)
      : []),
  ]);

const hasAncestorIn = (editor, nodeId: string, ids: ReadonlySet<string>) => {
  for (
    let parentId = editor.getNode(nodeId)?.parentId;
    parentId;
    parentId = editor.getNode(parentId)?.parentId
  ) {
    if (ids.has(parentId)) {
      return true;
    }
  }

  return false;
};

const getPreviewMatrix = (preview): DOMMatrix | null => {
  if (preview.resize) {
    const { anchorCanvas: anchor, scale } = preview.resize;

    return anchor && Number.isFinite(scale)
      ? new DOMMatrix()
          .translate(anchor.x, anchor.y)
          .scale(scale)
          .translate(-anchor.x, -anchor.y)
      : null;
  }

  if (preview.rotate) {
    const { centerCanvas: center, deltaRotation } = preview.rotate;

    return center
      ? new DOMMatrix()
          .translate(center.x, center.y)
          .rotate(deltaRotation ?? 0)
          .translate(-center.x, -center.y)
      : null;
  }

  return preview.delta
    ? new DOMMatrix().translate(preview.delta.x || 0, preview.delta.y || 0)
    : null;
};

// A mask plane rect (plane pixels) as a document rect's corners' bounds.
export const getMaskDirtyRect = (
  node: CompositeNode,
  plane: { bounds: Rect },
  rect: Rect
): Rect | null => {
  if (!node.maskMatrix) {
    return null;
  }

  const matrix = toDomMatrix(node.maskMatrix);
  const corners = [
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y],
    [rect.x, rect.y + rect.height],
    [rect.x + rect.width, rect.y + rect.height],
  ].map(([x, y]) =>
    matrix.transformPoint({ x: x + plane.bounds.x, y: y + plane.bounds.y })
  );
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);

  return {
    height: Math.max(...ys) - y,
    width: Math.max(...xs) - x,
    x,
    y,
  };
};
