import type { ContinuousZoomSession } from "@punchpress/engine";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PopoverTrigger } from "@/components/ui/popover";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";
import { useTargetEvent } from "../../platform/use-target-event";

const ZOOM_DOUBLE_DISTANCE = 120;

export const CanvasZoomControl = () => {
  const editor = useEditor();
  const zoom = useEditorViewportValue(
    (activeEditor) => activeEditor.viewport.zoom
  );
  const moved = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    session: ContinuousZoomSession;
    startX: number;
    startZoom: number;
  } | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const percent = Math.round(zoom * 100);

  const stopScrubbing = () => {
    editor.viewport.endContinuousZoom(dragRef.current?.session ?? null, "end");
    dragRef.current = null;
    setIsScrubbing(false);
    editor.viewport.setInteracting(false);
  };

  useTargetEvent(isScrubbing ? window : null, "blur", () => {
    dragRef.current = null;
    setIsScrubbing(false);
  });

  return (
    <Button
      aria-label="Canvas zoom"
      aria-valuemax={editor.viewport.maxZoom * 100}
      aria-valuemin={editor.viewport.minZoom * 100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}%`}
      className="text-muted-foreground min-w-12 !cursor-ew-resize touch-none tabular-nums select-none"
      data-scrubbing={isScrubbing ? "true" : undefined}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
          event.preventDefault();
          editor.viewport.zoomOut();
        } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
          event.preventDefault();
          editor.viewport.zoomIn();
        } else if (event.key === "Home") {
          event.preventDefault();
          editor.viewport.zoomTo(editor.viewport.minZoom);
        } else if (event.key === "End") {
          event.preventDefault();
          editor.viewport.zoomTo(editor.viewport.maxZoom);
        }
      }}
      onLostPointerCapture={stopScrubbing}
      onPointerCancel={stopScrubbing}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        event.preventDefault();
        moved.current = false;
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          pointerId: event.pointerId,
          session: editor.viewport.beginContinuousZoom("scrub"),
          startX: event.clientX,
          startZoom: zoom,
        };
        editor.viewport.setInteracting(true);
        setIsScrubbing(true);
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;

        if (!drag || drag.pointerId !== event.pointerId) {
          return;
        }

        if (!moved.current && Math.abs(event.clientX - drag.startX) < 3) {
          return;
        }
        moved.current = true;
        editor.viewport.zoomTo(
          drag.startZoom *
            2 ** ((event.clientX - drag.startX) / ZOOM_DOUBLE_DISTANCE),
          { continuous: true }
        );
      }}
      onPointerUp={stopScrubbing}
      render={
        <PopoverTrigger
          onClick={(event) => {
            if (moved.current && event.detail) {
              event.preventBaseUIHandler();
            }
          }}
        />
      }
      role="slider"
      size="toolbar"
      title="Click for Navigator or drag horizontally to zoom"
      type="button"
      variant="ghost"
    >
      {percent}%
    </Button>
  );
};
