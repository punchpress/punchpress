import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { useEditorViewportValue } from "@/editor-react/use-editor-viewport-value";

export const FreeTransform = () => {
  const points = useEditorSurfaceValue(
    (editor) => editor.pixelSelection.edit.overlay
  );
  const zoom = useEditorViewportValue((editor) => editor.viewport.zoom);
  if (!points) return null;
  const outline = points
    .slice(0, 4)
    .map((p) => p.x + "," + p.y)
    .join(" ");
  const pivot = points[8];
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-40 overflow-visible"
      data-testid="free-transform"
      height={1}
      width={1}
    >
      <polygon
        points={outline}
        fill="none"
        stroke="white"
        strokeOpacity=".85"
        strokeWidth={3 / zoom}
      />
      <polygon
        points={outline}
        className="canvas-pixel-selection-transform-outline"
      />
      {points.slice(0, 8).map((p, i) => (
        <rect
          data-grip={i}
          key={["nw", "ne", "se", "sw", "n", "e", "s", "w"][i]}
          x={p.x - 4.5 / zoom}
          y={p.y - 4.5 / zoom}
          width={9 / zoom}
          height={9 / zoom}
          rx={1.5 / zoom}
          className="canvas-pixel-selection-transform-handle"
        />
      ))}
      <g
        transform={`translate(${pivot.x} ${pivot.y}) scale(${1 / zoom})`}
        data-grip="pivot"
      >
        <circle r="6" fill="white" stroke="black" strokeWidth="1.25" />
        <path d="M-10 0H10M0 -10V10" stroke="white" strokeWidth="3" />
        <path d="M-10 0H10M0 -10V10" stroke="black" strokeWidth="1.5" />
        <circle r="2.75" fill="var(--canvas-transform)" stroke="white" />
      </g>
    </svg>
  );
};
