import type { Editor } from "../../editor";
import {
  type SelectionMask,
  trimMask,
} from "../../raster/pixel-selection/mask";
import { intersectRect } from "../../raster/pixel-selection/mask-blit";
import {
  type AffineMatrix,
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
  type SelectionPlane,
} from "../../raster/pixel-selection/plane";
import {
  invertMatrix,
  multiplyMatrix,
} from "../../selection/transform/node-transform-matrix";
import type { SelectionCoverage } from "./layer-mask-commands";
import { createMaskPlane, cropPlane, resampleGrid } from "./mask-plane";
import { getMaskMatrix } from "./mask-space";
import { getMaskableNode } from "./mask-target";

// Layer masks and Pixel Selections are both 8-bit coverage; these adapters
// carry one into the other's space through document space.

// The visible Pixel Selection as coverage for a mask on `nodeId`, when that
// layer sits on the selection's plane.
export const getSelectionCoverage = (
  editor: Editor,
  nodeId: string
): SelectionCoverage | null => {
  const mask = editor.pixelSelection.getMask();
  const plane = mask ? editor.pixelSelection.getPlane() : null;
  const planeToWorld =
    plane && resolveSelectionPlane(editor, nodeId)?.id === plane.id
      ? getPlaneToWorldMatrix(editor, plane)
      : null;

  if (!(mask && planeToWorld)) {
    return null;
  }

  const { data, rect } = mask;

  return {
    data,
    height: rect.height,
    matrix: multiplyMatrix(planeToWorld, translation(rect.x, rect.y)),
    width: rect.width,
  };
};

// Photoshop's Load Selection from a layer mask: the mask's own values,
// `outside` included, on the plane that owns the layer. Enabled, Density,
// and Feather do not apply. `undefined` when the mask can't load yet.
export const getLayerMaskSelection = (
  editor: Editor,
  nodeId: string
): { mask: SelectionMask | null; plane: SelectionPlane } | undefined => {
  const node = getMaskableNode(editor, nodeId);
  const layerMask = node?.mask;
  const plane =
    node && layerMask ? resolveSelectionPlane(editor, node.id) : null;
  const planeToWorld = plane && getPlaneToWorldMatrix(editor, plane);
  const worldToPlane = planeToWorld && invertMatrix(planeToWorld);
  const pixels = node && worldToPlane ? editor.getMaskPixels(node.id) : null;

  if (
    !(node && layerMask && plane && worldToPlane) ||
    (layerMask.src && !pixels)
  ) {
    return undefined;
  }

  const { outside } = layerMask;
  const placed = pixels
    ? resampleGrid(
        {
          data: pixels.data,
          height: pixels.bounds.height,
          width: pixels.bounds.width,
        },
        multiplyMatrix(
          worldToPlane,
          multiplyMatrix(
            getMaskMatrix(editor, node, layerMask),
            translation(pixels.bounds.x, pixels.bounds.y)
          )
        ),
        outside
      )
    : null;
  const planeRect = { height: plane.height, width: plane.width, x: 0, y: 0 };
  const rect =
    outside || !placed ? planeRect : intersectRect(placed.bounds, planeRect);
  const values =
    rect &&
    (placed
      ? cropPlane(placed, rect, outside)
      : createMaskPlane(rect, outside));
  const mask =
    values &&
    trimMask({
      data: values.data,
      planeHeight: plane.height,
      planeWidth: plane.width,
      rect,
    });

  return { mask: mask ?? null, plane };
};

const translation = (x: number, y: number): AffineMatrix => ({
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: x,
  f: y,
});
