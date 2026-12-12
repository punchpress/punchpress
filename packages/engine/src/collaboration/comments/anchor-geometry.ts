import type { CommentAnchor, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { isGroupNode, isVectorNode } from "../../nodes/node-tree";
import type {
  Bounds,
  TransformFrame,
} from "../../nodes/primitives/geometry-types";
import {
  getLocalPointFromTransformFrame,
  getNodeWorldTransform,
  getWorldPointFromTransformFrame,
} from "../../nodes/primitives/rotation";
import { getSelectionPreviewDelta } from "../../selection/queries/node-queries";

// tldraw `thread-state.ts` (`anchorPagePoint`, `impreciseShapePinInset`,
// `regionAnchorPinCorner`). Shape anchors store a spot normalized to the
// node's own box and map it through the node's world transform, so pins
// ride move, resize, rotate and flip. A path inside a vector also rides
// the vector's own transform. Groups and vectors have no single box; they
// use their world bounds.

type Point = { x: number; y: number };
type ShapeAnchor = Extract<CommentAnchor, { type: "shape" }>;
type RegionAnchor = Extract<CommentAnchor, { type: "region" }>;

// Imprecise pins sit at the node's top-right corner, inset toward its
// centre by a fixed screen distance.
const IMPRECISE_SPOT: Point = { x: 1, y: 0 };
const IMPRECISE_PIN_INSET_PX = 20;
const REGION_PIN_CORNER: Point = { x: 1, y: 1 };

interface NodeBox {
  toLocal(world: Point): Point;
  toWorld(spot: Point): Point;
}

// The world point an anchor stands for, before any screen inset.
export const getAnchorWorldPoint = (
  editor: Editor,
  anchor: CommentAnchor
): Point | null => {
  switch (anchor.type) {
    case "shape": {
      const box = getNodeBox(editor, anchor.shapeId);
      return box?.toWorld(anchor.isPrecise ? anchor : IMPRECISE_SPOT) ?? null;
    }
    case "point":
      return { x: anchor.x, y: anchor.y };
    case "region":
      return getRegionPinPoint(anchor);
    case "page":
      return null;
  }
};

// Where the pin draws, in world units at the current zoom: imprecise node
// pins step inward from the corner along the node's own axes.
export const getAnchorPinPoint = (
  editor: Editor,
  anchor: CommentAnchor
): Point | null => {
  const point = getAnchorWorldPoint(editor, anchor);

  if (!point || anchor.type !== "shape" || anchor.isPrecise) {
    return point;
  }

  const box = getNodeBox(editor, anchor.shapeId);
  if (!box) {
    return point;
  }
  const origin = box.toWorld({ x: 0, y: 0 });
  const xAxis = unit(subtract(box.toWorld({ x: 1, y: 0 }), origin));
  const yAxis = unit(subtract(box.toWorld({ x: 0, y: 1 }), origin));
  const inset = IMPRECISE_PIN_INSET_PX / (editor.zoom || 1);

  return {
    x: point.x - xAxis.x * inset + yAxis.x * inset,
    y: point.y - xAxis.y * inset + yAxis.y * inset,
  };
};

export const getShapeAnchorAt = (
  editor: Editor,
  nodeId: string,
  world: Point,
  isPrecise: boolean
): ShapeAnchor => {
  const spot = getNodeBox(editor, nodeId)?.toLocal(world) ?? {
    x: 0.5,
    y: 0.5,
  };

  return {
    isPrecise,
    shapeId: nodeId,
    type: "shape",
    x: clampUnit(spot.x),
    y: clampUnit(spot.y),
  };
};

// The region a drag drew, with the pin at the corner the drag ended on.
export const getRegionAnchor = (start: Point, end: Point): RegionAnchor => {
  return {
    h: Math.abs(end.y - start.y),
    pinX: end.x >= start.x ? 1 : 0,
    pinY: end.y >= start.y ? 1 : 0,
    type: "region",
    w: Math.abs(end.x - start.x),
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
  };
};

const getRegionPinPoint = (anchor: RegionAnchor): Point => {
  const corner =
    anchor.pinX === undefined || anchor.pinY === undefined
      ? REGION_PIN_CORNER
      : { x: anchor.pinX, y: anchor.pinY };

  return {
    x: anchor.x + corner.x * anchor.w,
    y: anchor.y + corner.y * anchor.h,
  };
};

const getNodeBox = (editor: Editor, nodeId: string): NodeBox | null => {
  const node = editor.getNode(nodeId);

  if (!node) {
    return null;
  }

  const delta = getDragDelta(editor, node);
  const bounds =
    isGroupNode(node) || isVectorNode(node)
      ? null
      : editor.getNodeTransformBounds(nodeId);

  if (bounds && bounds.width > 0 && bounds.height > 0) {
    const frames = getNodeFrames(editor, node, bounds);

    return {
      toLocal: (world) => {
        const local = frames.reduceRight(
          (point, frame) => getLocalPointFromTransformFrame(frame, point),
          { x: world.x - delta.x, y: world.y - delta.y }
        );
        return {
          x: (local.x - bounds.minX) / bounds.width,
          y: (local.y - bounds.minY) / bounds.height,
        };
      },
      toWorld: (spot) => {
        const world = frames.reduce(
          (point, frame) => getWorldPointFromTransformFrame(frame, point),
          {
            x: bounds.minX + spot.x * bounds.width,
            y: bounds.minY + spot.y * bounds.height,
          }
        );
        return { x: world.x + delta.x, y: world.y + delta.y };
      },
    };
  }

  const world = editor.getNodeWorldBounds(nodeId);

  if (!world) {
    return null;
  }

  return {
    toLocal: (point) => ({
      x: world.width > 0 ? (point.x - world.minX) / world.width : 0.5,
      y: world.height > 0 ? (point.y - world.minY) / world.height : 0.5,
    }),
    toWorld: (spot) => ({
      x: world.minX + spot.x * world.width + delta.x,
      y: world.minY + spot.y * world.height + delta.y,
    }),
  };
};

// Innermost first: the node's own frame, then its vector's (node-queries
// `getVectorChildPathWorldPoints`).
const getNodeFrames = (
  editor: Editor,
  node: NodeDocument,
  bounds: Bounds
): TransformFrame[] => {
  if (!("transform" in node)) {
    return [];
  }

  const frames: TransformFrame[] = [getNodeWorldTransform(node, bounds)];
  const parent = editor.getNode(node.parentId);
  const parentBox = isVectorNode(parent)
    ? editor.getNodeRenderGeometry(parent.id)?.bbox
    : null;

  if (parent && parentBox && "transform" in parent) {
    frames.push(getNodeWorldTransform(parent, parentBox));
  }

  return frames;
};

// A live drag moves nodes by a preview delta before it commits; a node
// inside a dragged group or artboard rides its ancestor's delta.
const getDragDelta = (editor: Editor, node: NodeDocument): Point => {
  let current: NodeDocument | null | undefined = node;

  while (current) {
    const delta = getSelectionPreviewDelta(editor, [current.id]);

    if (delta) {
      return delta;
    }

    current = editor.getNode(current.parentId);
  }

  return { x: 0, y: 0 };
};

const subtract = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });

const unit = (vector: Point) => {
  const length = Math.hypot(vector.x, vector.y);
  return length > 0
    ? { x: vector.x / length, y: vector.y / length }
    : { x: 0, y: 0 };
};

const clampUnit = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5;
