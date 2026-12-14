import { useEditorSurfaceValue } from "../../../../editor-react/use-editor-surface-value";
import { CanvasIndicator } from "./indicator";

interface PreviewBounds {
  height: number;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  width: number;
}

interface PreviewPath {
  d: string;
  key?: string;
  transform?: string | null;
}

const HOVER_OUTSET_PX = 1;

const PathHoverPreview = ({
  bbox,
  bounds,
  paths,
  transform,
}: {
  bbox: PreviewBounds;
  bounds: PreviewBounds;
  paths: PreviewPath[];
  transform?: string;
}) => {
  const previewTransform = transform
    ? `translate3d(${bounds.minX}px, ${bounds.minY}px, 0) ${transform}`
    : `translate3d(${bounds.minX}px, ${bounds.minY}px, 0)`;

  return (
    <div
      className="canvas-hover-preview pointer-events-none absolute"
      data-preview-kind="path"
      style={{
        height: `${Math.max(1, bounds.height)}px`,
        transform: previewTransform,
        transformOrigin: "center center",
        width: `${Math.max(1, bounds.width)}px`,
      }}
    >
      <CanvasIndicator bbox={bbox} paths={paths} />
    </div>
  );
};

const BoundsHoverPreview = ({
  bounds,
  transform,
}: {
  bounds: PreviewBounds;
  transform?: string;
}) => {
  return (
    <div
      className="canvas-hover-preview pointer-events-none absolute"
      data-preview-kind="bounds"
      style={{
        height: `${bounds.height + HOVER_OUTSET_PX * 2}px`,
        transform: transform
          ? `translate3d(${bounds.minX - HOVER_OUTSET_PX}px, ${bounds.minY - HOVER_OUTSET_PX}px, 0) ${transform}`
          : `translate3d(${bounds.minX - HOVER_OUTSET_PX}px, ${bounds.minY - HOVER_OUTSET_PX}px, 0)`,
        transformOrigin: "center center",
        width: `${bounds.width + HOVER_OUTSET_PX * 2}px`,
      }}
    />
  );
};

export const CanvasHoverPreview = () => {
  const hoveredNodePreview = useEditorSurfaceValue((editor) => {
    return editor.nodes.getHoveredPreview();
  });

  if (!hoveredNodePreview) {
    return null;
  }

  if (
    hoveredNodePreview.kind === "path" &&
    "paths" in hoveredNodePreview &&
    hoveredNodePreview.paths
  ) {
    return (
      <PathHoverPreview
        bbox={hoveredNodePreview.bbox}
        bounds={hoveredNodePreview.bounds}
        paths={hoveredNodePreview.paths}
        transform={hoveredNodePreview.transform}
      />
    );
  }

  if (!hoveredNodePreview.bounds) {
    return null;
  }

  return (
    <BoundsHoverPreview
      bounds={hoveredNodePreview.bounds}
      transform={hoveredNodePreview.transform}
    />
  );
};
