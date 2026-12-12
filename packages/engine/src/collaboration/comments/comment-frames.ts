import type {
  ArtboardNodeDocument,
  CommentAnchor,
  NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

// Frames (artboards) as comment context: the comment tool falls back to the
// innermost frame under a click, and agents read and write coordinates local
// to a frame's top-left corner.

export interface Rect {
  h: number;
  w: number;
  x: number;
  y: number;
}

// The innermost visible frame holding the rect's centre. Paint order puts
// nested frames after their parents, so the last match is the innermost.
export const findFrameAt = (
  editor: Editor,
  rect: Rect
): ArtboardNodeDocument | null => {
  const center = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };

  return (
    [...editor.nodes]
      .reverse()
      .find((node: NodeDocument): node is ArtboardNodeDocument => {
        if (
          node.type !== "artboard" ||
          !editor.isNodeEffectivelyVisible(node.id)
        ) {
          return false;
        }

        const bounds = editor.getNodeWorldBounds(node.id);
        return Boolean(
          bounds &&
          center.x >= bounds.minX &&
          center.x <= bounds.maxX &&
          center.y >= bounds.minY &&
          center.y <= bounds.maxY
        );
      }) ?? null
  );
};

// The world origin of frame-local coordinates; no frame means world space.
export const fromFrameLocal = (editor: Editor, frameId: string | undefined) => {
  if (frameId === undefined) {
    return { x: 0, y: 0 };
  }

  const frame = editor.getNode(frameId);
  const bounds =
    frame?.type === "artboard" ? editor.getNodeWorldBounds(frameId) : null;

  return bounds ? { x: bounds.minX, y: bounds.minY } : null;
};

export const toFrameSummary = (editor: Editor, frame: { id: string }) => {
  const bounds = editor.getNodeWorldBounds(frame.id);

  return {
    bounds: bounds
      ? { h: bounds.height, w: bounds.width, x: bounds.minX, y: bounds.minY }
      : null,
    id: frame.id,
    name: editor.getLayerRow(frame.id)?.label ?? frame.id,
  };
};

export const toAgentAnchor = (
  editor: Editor,
  anchor: CommentAnchor,
  frame: { id: string } | null
) => {
  const origin = frame ? fromFrameLocal(editor, frame.id) : null;
  const local = (x: number, y: number) => ({
    frameId: origin && frame ? frame.id : null,
    x: x - (origin?.x ?? 0),
    y: y - (origin?.y ?? 0),
  });

  switch (anchor.type) {
    case "shape":
      return {
        isPrecise: anchor.isPrecise,
        nodeId: anchor.shapeId,
        type: "node" as const,
        x: anchor.x,
        y: anchor.y,
      };
    case "point":
      return { type: "point" as const, ...local(anchor.x, anchor.y) };
    case "region":
      return {
        h: anchor.h,
        type: "region" as const,
        w: anchor.w,
        ...local(anchor.x, anchor.y),
      };
    case "page":
      return { type: "page" as const };
  }
};
