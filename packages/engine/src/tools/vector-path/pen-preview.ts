import { getVectorBezierHandleAppearance } from "./handle-appearance";
import type { PenPreviewState, VectorPoint2D } from "./types";

interface PreviewVectorSegment {
  handleIn: VectorPoint2D;
  handleOut: VectorPoint2D;
  point: VectorPoint2D;
}

interface PreviewVectorContour {
  closed: boolean;
  segments: readonly PreviewVectorSegment[];
}

export const getPenPreviewHandleAppearance = () => {
  return getVectorBezierHandleAppearance();
};

export const getPenPreviewEndpoint = (
  contour: PreviewVectorContour,
  preview: PenPreviewState
) => {
  if (preview.target?.type !== "start-anchor") {
    return preview.pointer;
  }

  return contour.segments[preview.target.segmentIndex]?.point || null;
};

export const getPenPreviewHandleIn = (
  contour: PreviewVectorContour,
  preview: PenPreviewState
) => {
  if (preview.handleIn) {
    return preview.handleIn;
  }

  if (preview.target?.type === "start-anchor") {
    return contour.segments[preview.target.segmentIndex]?.handleIn || null;
  }

  return null;
};

export const getPenPreviewHandleOut = (preview: PenPreviewState) => {
  if (!preview.handleIn) {
    return null;
  }

  return {
    x: -preview.handleIn.x,
    y: -preview.handleIn.y,
  };
};

export const shouldShowPenPreviewHandles = (preview: PenPreviewState) => {
  return Boolean(preview.handleIn) && preview.target?.type !== "start-anchor";
};

export const shouldShowPenPreviewGhostAnchor = (preview: PenPreviewState) => {
  return shouldShowPenPreviewHandles(preview);
};
