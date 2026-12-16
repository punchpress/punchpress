import type { Editor } from "@punchpress/engine";
import { useEditorSurfaceSelection } from "@/editor-react/use-editor-surface-selection";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";
import { useSettlingFlag } from "../../platform/use-settling-flag";

const CARET_SCREEN_WIDTH_PX = 1.5;
const CARET_RING_SCREEN_PX = 1;
const CARET_SETTLE_MS = 450;

const selectCaretStops = (editor: Editor) =>
  editor.tools.textEditing.caretStops;
const selectEditingSelection = (editor: Editor) =>
  editor.tools.textEditing.selection;

export const CanvasTextSelectionMarks = ({ height }: { height: number }) => {
  const stops = useEditorValue(selectCaretStops);
  const { end, start } = useEditorValue(selectEditingSelection);
  const zoom = useEditorViewportValue((editor) => editor.viewport.zoom);
  const isCaretSettling = useCaretSettling(start, end, stops);

  const browsing = useEditorSurfaceSelection((editor) =>
    editor.nodes.fonts.isBrowsing()
  );
  if (browsing || !stops) {
    return null;
  }

  const getStop = (index: number) => {
    return stops[Math.min(Math.max(index, 0), stops.length - 1)] ?? 0;
  };
  const selectionLeft = getStop(Math.min(start, end));
  const selectionRight = getStop(Math.max(start, end));

  if (start !== end) {
    return (
      <div
        aria-hidden="true"
        className="canvas-text-selection pointer-events-none absolute top-1/2 -translate-y-1/2"
        data-testid="canvas-text-selection"
        style={{
          height: `${height}px`,
          left: `${selectionLeft}px`,
          width: `${selectionRight - selectionLeft}px`,
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
      data-testid="canvas-text-caret"
      style={{
        animation: isCaretSettling
          ? "none"
          : "canvas-caret-blink 1.1s steps(1, end) infinite",
        backgroundColor: "#111111",
        boxShadow: `0 0 0 ${CARET_RING_SCREEN_PX / zoom}px rgba(255, 255, 255, 0.95)`,
        height: `${height}px`,
        left: `${selectionLeft}px`,
        width: `${CARET_SCREEN_WIDTH_PX / zoom}px`,
      }}
    />
  );
};

const useCaretSettling = (
  start: number,
  end: number,
  stops: readonly number[] | null | undefined
) => {
  const motionKey = `${start}:${end}:${stops?.join(",")}`;

  return useSettlingFlag(motionKey, CARET_SETTLE_MS);
};
