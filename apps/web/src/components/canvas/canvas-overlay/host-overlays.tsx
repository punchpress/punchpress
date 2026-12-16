import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { useViewportChangeRevision } from "../../../editor-react/use-viewport-change-revision";
import { useComponents } from "../../../embed/components-context";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { CommentsOverlay } from "../comments/comments-overlay";
import { CanvasSelectionForeground } from "./selection/selection-foreground";
import { CanvasSelectionMarquee } from "./selection/selection-marquee";
import { PixelSelectionTaskBar } from "./task-bar/task-bar";
import { CanvasTextPathGuides } from "./text/path-guides";
import {
  CanvasMultiVectorEditor,
  CanvasVectorEditor,
} from "./vector-path/editor";

export const CanvasHostOverlays = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasOverlay);
  const { SelectionToolbar } = useComponents();
  const isRasterCropping = useEditorValue((_, state) =>
    Boolean(state.rasterCropSession)
  );
  const viewportRevision = useViewportChangeRevision();

  const pixels = useEditorSurfaceValue(
    (editor) =>
      editor.pixelSelection.isActive || editor.pixelSelection.edit.active
  );
  return (
    <>
      {isRasterCropping ? null : (
        <>
          <CanvasSelectionMarquee />
          {!pixels && SelectionToolbar ? <SelectionToolbar /> : null}
          <PixelSelectionTaskBar />
          <CanvasTextPathGuides viewportRevision={viewportRevision} />
          <CanvasMultiVectorEditor viewportRevision={viewportRevision} />
          <CanvasVectorEditor viewportRevision={viewportRevision} />
          {!pixels && (
            <CanvasSelectionForeground viewportRevision={viewportRevision} />
          )}
        </>
      )}
      <CommentsOverlay />
    </>
  );
};
