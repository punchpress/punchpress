import { useEditorPreviewValue } from "../../../editor-react/use-editor-preview-value";

// Stage-local marching ants: the engine traces the outline in plane px and
// supplies the plane-to-world matrix, so strokes stay 1px on screen.
export const CanvasPixelSelectionOverlay = () => {
  const overlay = useEditorPreviewValue((editor) =>
    editor.pixelSelection.getOverlay()
  );

  if (!overlay) {
    return null;
  }

  const { antsOffset, antsPath, planeToWorld: m, previewPath } = overlay;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-40 overflow-visible"
      data-testid="pixel-selection-overlay"
      height={1}
      width={1}
    >
      <g transform={`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`}>
        {antsPath ? (
          <MarchingAnts
            path={antsPath}
            transform={`translate(${antsOffset.x} ${antsOffset.y})`}
          />
        ) : null}
        {previewPath ? <MarchingAnts path={previewPath} /> : null}
      </g>
    </svg>
  );
};

const MarchingAnts = ({
  path,
  transform,
}: {
  path: string;
  transform?: string;
}) => (
  <g transform={transform}>
    <path
      className="canvas-pixel-selection-ants"
      d={path}
      data-stroke="light"
    />
    <path className="canvas-pixel-selection-ants" d={path} data-stroke="dark" />
  </g>
);
