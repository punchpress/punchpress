import {
  getKerningWidthPx,
  isNodeVisible,
  resolveTrackingPx,
} from "@punchpress/engine";
import { useEffect, useRef, useState } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../editor-react/use-editor-viewport-value";

// The caret lives in document space, so its stroke is divided by zoom to
// keep a constant on-screen weight. A dark core with a light ring stays
// visible on both light and dark artwork.
const CARET_SCREEN_WIDTH_PX = 1.5;
const CARET_RING_SCREEN_PX = 1;

const measurementCanvas =
  typeof document === "undefined" ? null : document.createElement("canvas");
const measurementContext = measurementCanvas?.getContext("2d");

const clamp = (value, min, max) => {
  return Math.min(Math.max(value, min), max);
};

const measureTextWidth = (input, text, node) => {
  if (!measurementContext) {
    return 0;
  }

  measurementContext.font = window.getComputedStyle(input).font;

  const width = measurementContext.measureText(text).width;
  const characterCount = [...text].length;
  const trackingWidth =
    Math.max(characterCount - 1, 0) *
    resolveTrackingPx(node.tracking, node.fontSize);

  return Math.max(
    width + trackingWidth + getKerningWidthPx(node, characterCount),
    0
  );
};

// Input offsets count UTF-16 units; character styles count code points.
const toCharacterIndex = (value: string, offset: number) => {
  return [...value.slice(0, offset)].length;
};

export const CanvasTextEditor = () => {
  const editor = useEditor();
  const editingNode = useEditorValue((editor) => {
    return isNodeVisible(editor.editingNode) ? editor.editingNode : null;
  });
  // The input and caret share the edited node's render frame and transform,
  // so they line up with the artwork painted in the node's shell (including
  // flips, which the selection frame's transform omits).
  const editingFrame = useEditorValue(
    (editor) => editor.editingRenderFrame || editor.editingFrame
  );
  const editingText = useEditorValue((_, state) => state.editingText);
  const editingNodeId = editingNode?.id;
  const fontFamily = useEditorValue((editor) => editor.editingFontFamily);
  const zoom = useEditorViewportValue((editor) => editor.zoom);
  const ignoreInitialBlurRef = useRef(false);
  const inputRef = useRef(null);
  const [caretRevision, setCaretRevision] = useState(0);
  const [selectionRange, setSelectionRange] = useState({ end: 0, start: 0 });
  const [isCaretSettling, setIsCaretSettling] = useState(true);

  const updateSelectionRange = (input) => {
    const end = input.selectionEnd ?? input.value.length;
    const start = input.selectionStart ?? input.value.length;

    setSelectionRange({ end, start });
    editor.setEditingSelection({
      end: toCharacterIndex(input.value, end),
      start: toCharacterIndex(input.value, start),
    });
    setCaretRevision((value) => value + 1);
  };

  const syncSelectionRange = () => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    window.requestAnimationFrame(() => {
      updateSelectionRange(input);
    });
  };

  // Focus once per edit session; node updates while typing or kerning must
  // not move the caret.
  useEffect(() => {
    if (!editingNodeId) {
      return;
    }

    const input = inputRef.current;
    if (!input) {
      return;
    }

    ignoreInitialBlurRef.current = true;
    input.focus({ preventScroll: true });
    const caretPosition = input.value.length;
    input.setSelectionRange(caretPosition, caretPosition);
    setSelectionRange({
      end: caretPosition,
      start: caretPosition,
    });
    setCaretRevision((value) => value + 1);

    const timeoutId = window.setTimeout(() => {
      ignoreInitialBlurRef.current = false;
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
      ignoreInitialBlurRef.current = false;
    };
  }, [editingNodeId]);

  useEffect(() => {
    setIsCaretSettling(true);

    const timeoutId = window.setTimeout(() => {
      if (caretRevision < 0) {
        return;
      }

      setIsCaretSettling(false);
    }, 450);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [caretRevision]);

  if (!(editingNode && editingFrame)) {
    return null;
  }

  const frame = editingFrame.bounds;
  const input = inputRef.current;
  const hasCollapsedSelection = selectionRange.start === selectionRange.end;
  const caretIndex = hasCollapsedSelection ? selectionRange.end : null;
  const caretOffset =
    input && caretIndex !== null
      ? measureTextWidth(input, editingText.slice(0, caretIndex), editingNode)
      : 0;
  const totalTextWidth = input
    ? measureTextWidth(input, editingText, editingNode)
    : 0;
  const caretLeft =
    caretIndex !== null
      ? clamp(
          (frame.width - totalTextWidth) / 2 + caretOffset,
          2,
          frame.width - 2
        )
      : null;
  const caretHeight = Math.min(frame.height, editingNode.fontSize * 1.05);

  return (
    <div
      className="pointer-events-auto absolute z-10"
      style={{
        height: `${frame.height}px`,
        left: `${frame.minX}px`,
        top: `${frame.minY}px`,
        transform: editingFrame.transform,
        transformOrigin: "center center",
        width: `${frame.width}px`,
      }}
    >
      {caretLeft !== null ? (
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
            height: `${caretHeight}px`,
            left: `${caretLeft}px`,
            width: `${CARET_SCREEN_WIDTH_PX / zoom}px`,
          }}
        />
      ) : null}

      <input
        aria-label="Edit text layer"
        className="block h-full w-full min-w-0 appearance-none border-0 bg-transparent px-0 py-0 text-center font-normal leading-[1.05] shadow-none focus:outline-none"
        data-testid="canvas-text-input"
        key={editingNode.id}
        onBlur={() => {
          if (ignoreInitialBlurRef.current) {
            return;
          }

          editor.finalizeEditing();
        }}
        onChange={(event) => {
          editor.setEditingText(event.target.value);
          updateSelectionRange(event.currentTarget);
        }}
        onKeyDown={(event) => {
          // Sync first: arrow keys move the caret a frame before keyup.
          updateSelectionRange(event.currentTarget);
          if (editor.handleTextEditingKeyDown(event)) {
            return;
          }

          if (event.key === "Enter") {
            event.preventDefault();
            editor.finalizeEditing();
            return;
          }

          // Escape leaves editing and keeps the typed text, like Enter.
          if (event.key === "Escape") {
            event.preventDefault();
            editor.finalizeEditing();
          }
        }}
        onKeyUp={syncSelectionRange}
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={syncSelectionRange}
        onSelect={(event) => updateSelectionRange(event.currentTarget)}
        ref={inputRef}
        spellCheck={false}
        style={{
          caretColor: "transparent",
          color: "transparent",
          cursor: "text",
          fontFamily,
          fontSize: `${editingNode.fontSize}px`,
          letterSpacing: `${editingNode.tracking / 1000}em`,
          WebkitTextFillColor: "transparent",
          WebkitTextStroke: "0 transparent",
        }}
        type="text"
        value={editingText}
      />
    </div>
  );
};
