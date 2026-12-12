import {
  type ImageNodeDocument,
  type NodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getImageNodeBounds } from "../../nodes/image/image-capabilities";
import { createDefaultImageNode } from "../../nodes/image/model";
import { getChildIdsByParent } from "../../nodes/node-tree";
import { getNodeTransformForPinnedWorldPoint } from "../../nodes/primitives/rotation";
import type { RasterHistoryPatch, RasterRect } from "../contracts";
import { isOnPlane } from "./pixel-target";
import { planeToWorldPoint, type SelectionPlane } from "./plane";

/**
 * A new image node holding `src`, sized to `rect` in plane px and placed so
 * it covers exactly that rect of the plane.
 */
export const createPlaneImageNode = (
  editor: Editor,
  plane: SelectionPlane,
  { rect, src }: { rect: RasterRect; src: string },
  name: string
): ImageNodeDocument => {
  const planeNode = editor.getNode(plane.id);
  const planeTransform =
    planeNode && "transform" in planeNode ? planeNode.transform : null;
  const base = createDefaultImageNode({
    height: rect.height,
    name,
    src,
    width: rect.width,
  });
  const node: ImageNodeDocument = {
    ...base,
    transform: {
      ...base.transform,
      rotation: planeTransform?.rotation ?? 0,
      scaleX: planeTransform?.scaleX ?? 1,
      scaleY: planeTransform?.scaleY ?? 1,
    },
  };
  const origin = planeToWorldPoint(editor, plane, { x: rect.x, y: rect.y });

  return origin
    ? {
        ...node,
        transform: {
          ...node.transform,
          ...getNodeTransformForPinnedWorldPoint(
            node,
            getImageNodeBounds(node),
            { x: 0, y: 0 },
            origin
          ),
        },
      }
    : node;
};

/**
 * The parent and z-anchor a new Raster on `plane` goes into: next to the
 * active layer when it sits on the plane, else on top of the plane.
 */
export const getPlaneInsertion = (editor: Editor, plane: SelectionPlane) => {
  const active = editor.activeLayer;

  if (active && active.id !== plane.id && isOnPlane(editor, active, plane.id)) {
    return { anchorId: active.id, parentId: active.parentId };
  }

  if (plane.kind === "frame") {
    return { anchorId: null, parentId: plane.id };
  }

  const planeNode = editor.getNode(plane.id);

  return {
    anchorId: plane.id,
    parentId: planeNode?.parentId ?? ROOT_PARENT_ID,
  };
};

/**
 * Inserts `node` directly above `anchorId` (on top when null) under
 * `parentId` and makes it the active layer, keeping the current tool.
 */
export const insertLayerAbove = (
  editor: Editor,
  node: NodeDocument,
  { anchorId, parentId }: { anchorId: string | null; parentId: string }
) => {
  const tool = editor.activeTool;
  const state = editor.getState();

  state.insertNodes([{ ...node, parentId }]);

  const siblings = (
    getChildIdsByParent(editor.nodes).get(parentId) ?? []
  ).filter((id) => id !== node.id);
  const anchorIndex = anchorId ? siblings.indexOf(anchorId) : -1;

  siblings.splice(
    anchorIndex === -1 ? siblings.length : anchorIndex + 1,
    0,
    node.id
  );
  state.setNodeOrder(siblings, parentId);
  state.setActiveTool(tool);
};

export const combinePatches = (
  ...patches: (RasterHistoryPatch | null | undefined)[]
): RasterHistoryPatch | null => {
  const present = patches.filter(Boolean) as RasterHistoryPatch[];

  if (present.length === 0) {
    return null;
  }

  return {
    redo: () => {
      for (const patch of present) {
        patch.redo();
      }
    },
    undo: () => {
      for (const patch of [...present].reverse()) {
        patch.undo();
      }
    },
  };
};

export const blobToDataUrl = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";

  for (let index = 0; index < bytes.length; index += 0x80_00) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x80_00));
  }

  return `data:${blob.type || "image/png"};base64,${btoa(binary)}`;
};
