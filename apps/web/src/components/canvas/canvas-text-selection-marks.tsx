import { useEffect, useState } from "react";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";

// The caret lives in document space, so its stroke is divided by zoom to
// keep a constant on-screen weight. A dark core with a light ring stays
// visible on both light and dark artwork.
const CARET_SCREEN_WIDTH_PX = 1.5;
const CARET_RING_SCREEN_PX = 1;
const CARET_SETTLE_MS = 450;

const selectCaretStops = (editor) => editor.editingCaretStops;
const selectEditingSelection = (editor) => editor.editingSelection;

/**
 * Draws the caret and text selection from the engine's glyph layout, so both
 * follow kerning, tracking, and baseline shifts exactly.
 */
export const CanvasTextSelectionMarks = ({ height }: { height: number }) => {
  const stops = useEditorValue(selectCaretStops);
  const { end, start } = useEditorValue(selectEditingSelection);
  const zoom = useEditorViewportValue((editor) => editor.zoom);
  const isCaretSettling = useCaretSettling(start, end, stops);

  if (!stops) {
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

// The caret stays solid while it moves and starts blinking once it rests.
const useCaretSettling = (start: number, end: number, stops) => {
  const [isSettling, setIsSettling] = useState(true);
  // Restarts the settle timer whenever the caret or the glyphs move.
  const motionKey = `${start}:${end}:${stops?.join(",")}`;

  useEffect(() => {
    if (!motionKey) {
      return;
    }

    setIsSettling(true);
    const timeoutId = window.setTimeout(() => {
      setIsSettling(false);
    }, CARET_SETTLE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [motionKey]);

  return isSettling;
};
