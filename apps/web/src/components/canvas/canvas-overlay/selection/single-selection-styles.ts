import type { Editor } from "@punchpress/engine";

export const ROTATION_ZONE_SIZE = 56;
const EDGE_HIT_SIZE_PX = 20;

export const getSingleSelectionRotatePreviewDelta = (
  editor: Editor,
  nodeId: string
) => {
  const preview = editor.selection.preview.drag;
  const rotate = preview?.rotate;

  if (!(rotate && preview.nodeIds?.includes(nodeId))) {
    return 0;
  }

  return typeof rotate.deltaRotation === "number" &&
    Number.isFinite(rotate.deltaRotation)
    ? rotate.deltaRotation
    : 0;
};

export const getSingleSelectionResizePreviewFrame = (
  editor: Editor,
  nodeId: string
) => {
  const preview = editor.selection.preview.drag;
  const resize = preview?.resize;

  if (!(resize?.transformFrame && preview?.nodeIds?.includes(nodeId))) {
    return null;
  }

  return resize.transformFrame;
};

export const handlePositionStyle = {
  ne: { right: 0, top: 0 },
  nw: { left: 0, top: 0 },
  se: { bottom: 0, right: 0 },
  sw: { bottom: 0, left: 0 },
};

export const handleTransformStyle = {
  ne: "translate(50%, -50%)",
  nw: "translate(-50%, -50%)",
  se: "translate(50%, 50%)",
  sw: "translate(-50%, 50%)",
};

export const rotationZoneStyle = {
  ne: { right: -56, top: -56 },
  nw: { left: -56, top: -56 },
  se: { bottom: -56, right: -56 },
  sw: { bottom: -56, left: -56 },
};

export const resizeCursorClassName = {
  ne: "canvas-cursor-scale",
  nw: "canvas-cursor-scale",
  se: "canvas-cursor-scale",
  sw: "canvas-cursor-scale",
};

export const edgeCursorClassName = {
  e: "cursor-ew-resize",
  n: "cursor-ns-resize",
  s: "cursor-ns-resize",
  w: "cursor-ew-resize",
};

export const edgeHitAreaStyle = {
  e: {
    height: "100%",
    right: 0,
    top: 0,
    transform: "translateX(50%)",
    width: `${EDGE_HIT_SIZE_PX}px`,
  },
  n: {
    height: `${EDGE_HIT_SIZE_PX}px`,
    left: 0,
    top: 0,
    transform: "translateY(-50%)",
    width: "100%",
  },
  s: {
    bottom: 0,
    height: `${EDGE_HIT_SIZE_PX}px`,
    left: 0,
    transform: "translateY(50%)",
    width: "100%",
  },
  w: {
    height: "100%",
    left: 0,
    top: 0,
    transform: "translateX(-50%)",
    width: `${EDGE_HIT_SIZE_PX}px`,
  },
};

export const edgeLineStyle = {
  e: {
    height: "100%",
    left: "50%",
    top: 0,
    transform: "translateX(-50%)",
    width: "1.5px",
  },
  n: {
    height: "1.5px",
    left: 0,
    top: "50%",
    transform: "translateY(-50%)",
    width: "100%",
  },
  s: {
    height: "1.5px",
    left: 0,
    top: "50%",
    transform: "translateY(-50%)",
    width: "100%",
  },
  w: {
    height: "100%",
    left: "50%",
    top: 0,
    transform: "translateX(-50%)",
    width: "1.5px",
  },
};
