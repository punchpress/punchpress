import { useEditorValue } from "../../../../editor-react/use-editor-value";

// Stage-local, so lines sit in canvas units and keep a 1px screen stroke.
export const CanvasSnapGuides = () => {
  const guides = useEditorValue((_, state) => state.snapGuides);

  if (guides.length === 0) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      data-testid="snap-guides"
      height={1}
      width={1}
    >
      {guides.map((guide) => {
        const isVertical = guide.axis === "x";

        return (
          <line
            className="canvas-snap-guide"
            data-axis={guide.axis}
            data-position={guide.position}
            key={`${guide.axis}:${guide.position}`}
            x1={isVertical ? guide.position : guide.start}
            x2={isVertical ? guide.position : guide.end}
            y1={isVertical ? guide.start : guide.position}
            y2={isVertical ? guide.end : guide.position}
          />
        );
      })}
    </svg>
  );
};
