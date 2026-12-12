import type { NodeDocument } from "@punchpress/punch-schema";
import type { NodeRenderGeometry } from "../../nodes/node-capabilities-types";
import type { Bounds } from "../../nodes/primitives/geometry-types";
import { getNodeCssTransform } from "../../nodes/text/model";
import type { VectorMatrix2D, VectorPoint2D } from "./types";

export interface VectorPathHostMetrics {
  height: number;
  scrollLeft: number;
  scrollTop: number;
  width: number;
}

export interface VectorPathTransformTargetStyle {
  height: string;
  left: string;
  top: string;
  transform?: string;
  transformOrigin?: string;
  width: string;
}

const getBoundsCenter = (bounds: Bounds | null | undefined) => {
  if (!bounds) {
    return null;
  }

  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
};

export const getVectorPathGuideMatrix = (
  node: NodeDocument,
  geometry: NodeRenderGeometry,
  metrics: VectorPathHostMetrics,
  zoom: number,
  previewDelta: VectorPoint2D | null = null
): VectorMatrix2D | null => {
  const renderCenter = getBoundsCenter(geometry.bbox);

  if (!(renderCenter && zoom > 0 && "transform" in node)) {
    return null;
  }

  const transform = node.transform;
  const worldCenter = {
    x: transform.x + (previewDelta?.x || 0) + renderCenter.x,
    y: transform.y + (previewDelta?.y || 0) + renderCenter.y,
  };
  const rotation = ((transform.rotation || 0) * Math.PI) / 180;
  const scaleX = transform.scaleX ?? 1;
  const scaleY = transform.scaleY ?? 1;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const a = cos * scaleX * zoom;
  const b = sin * scaleX * zoom;
  const c = -sin * scaleY * zoom;
  const d = cos * scaleY * zoom;

  return {
    a,
    b,
    c,
    d,
    e:
      (worldCenter.x - metrics.scrollLeft) * zoom -
      (a * renderCenter.x + c * renderCenter.y),
    f:
      (worldCenter.y - metrics.scrollTop) * zoom -
      (b * renderCenter.x + d * renderCenter.y),
  };
};

export const getVectorPathTransformTargetStyle = (
  node: NodeDocument,
  geometry: NodeRenderGeometry,
  metrics: VectorPathHostMetrics,
  zoom: number,
  previewDelta: VectorPoint2D | null = null
): VectorPathTransformTargetStyle | null => {
  if (!(zoom > 0)) {
    return null;
  }

  const renderCenter = getBoundsCenter(geometry.bbox);

  if (!(renderCenter && "transform" in node)) {
    return null;
  }

  const transform = node.transform;
  const guideBounds = geometry.guide?.bounds;

  if (guideBounds) {
    const guideCenter = getBoundsCenter(guideBounds);

    if (!guideCenter) {
      return null;
    }

    const rotation = ((transform.rotation || 0) * Math.PI) / 180;
    const scaleX = transform.scaleX ?? 1;
    const scaleY = transform.scaleY ?? 1;
    const offset = {
      x: (guideCenter.x - renderCenter.x) * scaleX,
      y: (guideCenter.y - renderCenter.y) * scaleY,
    };
    const worldGuideCenter = {
      x:
        transform.x +
        (previewDelta?.x || 0) +
        renderCenter.x +
        (offset.x * Math.cos(rotation) - offset.y * Math.sin(rotation)),
      y:
        transform.y +
        (previewDelta?.y || 0) +
        renderCenter.y +
        (offset.x * Math.sin(rotation) + offset.y * Math.cos(rotation)),
    };
    const width = guideBounds.width * Math.abs(scaleX) * zoom;
    const height = guideBounds.height * Math.abs(scaleY) * zoom;

    return {
      height: `${height}px`,
      left: `${(worldGuideCenter.x - metrics.scrollLeft) * zoom - width / 2}px`,
      top: `${(worldGuideCenter.y - metrics.scrollTop) * zoom - height / 2}px`,
      width: `${width}px`,
    };
  }

  const overlayBounds = geometry.selectionBounds || geometry.bbox;

  if (!overlayBounds) {
    return null;
  }

  const left =
    (transform.x +
      (previewDelta?.x || 0) +
      overlayBounds.minX -
      metrics.scrollLeft) *
    zoom;
  const top =
    (transform.y +
      (previewDelta?.y || 0) +
      overlayBounds.minY -
      metrics.scrollTop) *
    zoom;

  return {
    height: `${overlayBounds.height * zoom}px`,
    left: `${left}px`,
    top: `${top}px`,
    transform: getNodeCssTransform(node),
    transformOrigin: `${(renderCenter.x - overlayBounds.minX) * zoom}px ${
      (renderCenter.y - overlayBounds.minY) * zoom
    }px`,
    width: `${overlayBounds.width * zoom}px`,
  };
};
