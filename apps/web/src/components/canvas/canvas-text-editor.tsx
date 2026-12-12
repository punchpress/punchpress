import { type Editor, isNodeVisible } from "@punchpress/engine";
import { useCallback, useRef } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useTargetEvent } from "../../platform/use-target-event";
import { CanvasTextSelectionMarks } from "./canvas-text-selection-marks";

// Input offsets count UTF-16 units; character styles count code points.
const toCharacterIndex = (value: string, offset: number) => {
  return [...value.slice(0, offset)].length;
};

const syncEditingSelection = (editor: Editor, input: HTMLInputElement) => {
  const end = input.selectionEnd ?? input.value.length;
  const start = input.selectionStart ?? input.value.length;

  editor.setEditingSelection({
    end: toCharacterIndex(input.value, end),
    start: toCharacterIndex(input.value, start),
  });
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
  const ignoreInitialBlurRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const updateSelectionRange = (input: HTMLInputElement) =>
    syncEditingSelection(editor, input);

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
  const attachInputRef = useCallback(
    (input: HTMLInputElement | null) => {
      inputRef.current = input;

      if (!(editingNodeId && input)) {
        return;
      }

      ignoreInitialBlurRef.current = true;
      input.focus({ preventScroll: true });
      const caretPosition = input.value.length;
      input.setSelectionRange(caretPosition, caretPosition);
      const caretIndex = toCharacterIndex(input.value, caretPosition);
      editor.setEditingSelection({ end: caretIndex, start: caretIndex });

      const timeoutId = window.setTimeout(() => {
        ignoreInitialBlurRef.current = false;
      }, 0);

      return () => {
        window.clearTimeout(timeoutId);
        ignoreInitialBlurRef.current = false;
        if (inputRef.current === input) {
          inputRef.current = null;
        }
      };
    },
    [editor, editingNodeId]
  );

  // The native highlight is hidden, and `select` only fires on release, so
  // follow `selectionchange` to draw the highlight live while dragging.
  useTargetEvent(editingNodeId ? document : null, "selectionchange", () => {
    const input = inputRef.current;
    if (input && document.activeElement === input) {
      syncEditingSelection(editor, input);
    }
  });

  if (!(editingNode && editingFrame?.bounds)) {
    return null;
  }

  const frame = editingFrame.bounds;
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
      <CanvasTextSelectionMarks height={caretHeight} />

      <input
        aria-label="Edit text layer"
        className="canvas-text-input block h-full w-full min-w-0 appearance-none border-0 bg-transparent px-0 py-0 text-center leading-[1.05] font-normal shadow-none focus:outline-none"
        data-testid="canvas-text-input"
        key={editingNode.id}
        onBlur={(event) => {
          // Character fields in the properties panel edit this text, so
          // moving focus there keeps edit mode.
          const nextFocus = event.relatedTarget;
          if (
            ignoreInitialBlurRef.current ||
            (nextFocus instanceof Element &&
              nextFocus.closest("[data-keeps-text-editing]"))
          ) {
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
        ref={attachInputRef}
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
