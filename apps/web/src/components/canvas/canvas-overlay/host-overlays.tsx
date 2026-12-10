import { PERF_COUNTERS } from "@punchpress/engine";
import { useEffect, useState } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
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

// Host-anchored overlay stack. Stage-local previews live in CanvasStageOverlays.
export const CanvasHostOverlays = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasOverlay);
  const editor = useEditor();
  const { SelectionToolbar } = useComponents();
  const isRasterCropping = useEditorValue((_, state) =>
    Boolean(state.rasterCropSession)
  );
  const [viewportRevision, setViewportRevision] = useState(0);

  useEffect(() => {
    const handleViewportChange = () => {
      setViewportRevision((value) => value + 1);
    };
    editor.onViewportChange = handleViewportChange;

    return () => {
      if (editor.onViewportChange === handleViewportChange) {
        editor.onViewportChange = null;
      }
    };
  }, [editor]);

  // Comments stay mounted through a raster crop, hidden, so drafts survive.
  return (
    <>
      {isRasterCropping ? null : (
        <>
          <CanvasSelectionMarquee />
          {SelectionToolbar ? <SelectionToolbar /> : null}
          <PixelSelectionTaskBar />
          <CanvasTextPathGuides viewportRevision={viewportRevision} />
          <CanvasMultiVectorEditor viewportRevision={viewportRevision} />
          <CanvasVectorEditor viewportRevision={viewportRevision} />
          <CanvasSelectionForeground viewportRevision={viewportRevision} />
        </>
      )}
      <CommentsOverlay />
    </>
  );
};
