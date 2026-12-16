import type { Editor } from "@punchpress/engine";
import type { NodeShellState, PlacementElements } from "./shell-state";

type SelectionDragPreview = NonNullable<Editor["selection"]["preview"]["drag"]>;

export const applyShellPreview = (
  { shellElement, transformElement }: PlacementElements,
  shellState: NodeShellState,
  preview: SelectionDragPreview
) => {
  const delta = preview.delta;

  if (!(preview.resize || preview.rotate)) {
    const minX = shellState.x + (delta?.x || 0);
    const minY = shellState.y + (delta?.y || 0);
    const width = `${shellState.width}px`;
    const height = `${shellState.height}px`;
    const innerTransform = shellState.transform || "";

    if (shellElement.style.width !== width) {
      shellElement.style.width = width;
    }

    if (shellElement.style.height !== height) {
      shellElement.style.height = height;
    }

    if (shellElement.style.transformOrigin) {
      shellElement.style.transformOrigin = "";
    }

    if (transformElement.style.transform !== innerTransform) {
      transformElement.style.transform = innerTransform;
    }

    if (transformElement.style.transformOrigin !== shellState.transformOrigin) {
      transformElement.style.transformOrigin = shellState.transformOrigin;
    }

    shellElement.style.transform = `translate3d(${minX}px, ${minY}px, 0)`;
    return;
  }

  const resizeBounds = getResizePreviewBounds(shellState, preview);
  const resizeFrame = preview.resize?.frame || null;
  const previewBounds = resizeBounds || {
    height: shellState.height,
    minX: shellState.x + (delta?.x || 0),
    minY: shellState.y + (delta?.y || 0),
    width: shellState.width,
  };
  const rotate = getRotatePreviewTransform(previewBounds, preview);
  const translate = `translate3d(${previewBounds.minX}px, ${previewBounds.minY}px, 0)`;

  shellElement.style.width = `${previewBounds.width}px`;
  shellElement.style.height = `${previewBounds.height}px`;
  shellElement.style.transformOrigin = rotate
    ? `${rotate.originX}px ${rotate.originY}px`
    : "";
  shellElement.style.transform = rotate
    ? `${translate} rotate(${rotate.rotation}deg)`
    : translate;
  transformElement.style.transform =
    resizeFrame?.transform || shellState.transform || "";
  transformElement.style.transformOrigin = resizeFrame
    ? "center center"
    : shellState.transformOrigin;
};

export const getShellPreviewKey = (preview: SelectionDragPreview) => {
  if (preview.resize) {
    const { anchorCanvas, frame, scale } = preview.resize;

    return frame
      ? `resize-frame:${frame.bounds?.minX}:${frame.bounds?.minY}:${frame.bounds?.width}:${frame.bounds?.height}:${frame.transform || ""}`
      : `resize:${anchorCanvas?.x}:${anchorCanvas?.y}:${scale}`;
  }

  if (preview.rotate) {
    const rotate = preview.rotate as {
      center?: { x: number; y: number };
      centerCanvas?: { x: number; y: number };
      deltaRotation?: number;
    };
    const center = rotate.centerCanvas ?? rotate.center;

    return `rotate:${center?.x}:${center?.y}:${rotate.deltaRotation}`;
  }

  return `move:${preview.delta?.x}:${preview.delta?.y}`;
};

const getResizePreviewBounds = (
  shellState: NodeShellState,
  preview: SelectionDragPreview
) => {
  const resize = preview.resize;

  if (!resize) {
    return null;
  }

  if (resize.frame?.bounds) {
    return resize.frame.bounds;
  }

  const scale =
    typeof resize.scale === "number" && Number.isFinite(resize.scale)
      ? resize.scale
      : 1;
  const anchor = resize.anchorCanvas;

  if (!anchor) {
    return null;
  }

  return {
    height: Math.max(1, shellState.height * scale),
    minX: anchor.x + (shellState.x - anchor.x) * scale,
    minY: anchor.y + (shellState.y - anchor.y) * scale,
    width: Math.max(1, shellState.width * scale),
  };
};

const getRotatePreviewTransform = (
  previewBounds: { minX: number; minY: number },
  preview: SelectionDragPreview
) => {
  const rotate = preview.rotate as
    | {
        center?: { x: number; y: number };
        centerCanvas?: { x: number; y: number };
        deltaRotation?: number;
      }
    | null
    | undefined;
  const center = rotate?.centerCanvas ?? rotate?.center;

  if (!center) {
    return null;
  }

  return {
    originX: center.x - previewBounds.minX,
    originY: center.y - previewBounds.minY,
    rotation:
      typeof rotate?.deltaRotation === "number" &&
      Number.isFinite(rotate.deltaRotation)
        ? rotate.deltaRotation
        : 0,
  };
};
