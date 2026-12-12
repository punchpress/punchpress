import {
  type Editor,
  incrementPerfCounter,
  PERF_COUNTERS,
} from "@punchpress/engine";
import { CheckIcon, CloseIcon } from "@/components/icons/editing";
import { Button } from "@/components/ui/button";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSurfaceValue } from "../../../editor-react/use-editor-surface-value";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";

const HANDLE_PX = 8;
const OUTLINE_HANDLES = ["nw", "ne", "se", "sw"];

// Render-only: the engine hit-tests and drags the box; presses on the
// canvas reach `editor.pixelSelection.transform` through the canvas host.
export const CanvasPixelSelectionTransformOverlay = () => {
  const overlay = useEditorSurfaceValue((activeEditor) =>
    activeEditor.pixelSelection.transform.getOverlay()
  );

  if (!overlay) {
    return null;
  }

  return <ActivePixelSelectionTransformOverlay overlay={overlay} />;
};

type PixelSelectionTransformOverlayData = NonNullable<
  ReturnType<Editor["pixelSelection"]["transform"]["getOverlay"]>
>;

const ActivePixelSelectionTransformOverlay = ({
  overlay,
}: {
  overlay: PixelSelectionTransformOverlayData;
}) => {
  incrementPerfCounter(PERF_COUNTERS.renderPixelSelectionOverlay);
  const editor = useEditor();
  const zoom = useEditorViewportValue((activeEditor) => activeEditor.zoom);

  const handleSize = HANDLE_PX / zoom;
  const byHandle: Record<string, { x: number; y: number }> = Object.fromEntries(
    overlay.handles.map(({ handle, point }) => [handle, point])
  );
  const outline = OUTLINE_HANDLES.map(
    (handle) => `${byHandle[handle].x},${byHandle[handle].y}`
  ).join(" ");
  const anchor = byHandle.s;

  return (
    <>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-40 overflow-visible"
        data-testid="pixel-selection-transform-overlay"
        height={1}
        width={1}
      >
        <polygon
          className="canvas-pixel-selection-transform-outline"
          points={outline}
        />
        {overlay.handles.map(({ handle, point }) => (
          <rect
            className="canvas-pixel-selection-transform-handle"
            height={handleSize}
            key={handle}
            width={handleSize}
            x={point.x - handleSize / 2}
            y={point.y - handleSize / 2}
          />
        ))}
      </svg>
      <div
        className="absolute z-50 flex gap-1"
        data-pixel-selection-transform-controls="true"
        style={{
          left: anchor.x,
          top: anchor.y + 16 / zoom,
          transform: `translate(-50%, 0) scale(${1 / zoom})`,
          transformOrigin: "top center",
        }}
      >
        <Button
          aria-label="Cancel Transform Selection"
          onClick={() => editor.pixelSelection.transform.cancel()}
          size="icon-chrome"
          type="button"
          variant="outline"
        >
          <CloseIcon />
        </Button>
        <Button
          aria-label="Commit Transform Selection"
          data-testid="pixel-selection-transform-commit"
          onClick={() => editor.pixelSelection.transform.commit()}
          size="icon-chrome"
          type="button"
        >
          <CheckIcon />
        </Button>
      </div>
    </>
  );
};
