import type { Editor } from "@punchpress/engine";
import { useCallback, useRef } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useTargetEvent } from "../../platform/use-target-event";
import { attachTextPointerSelection } from "./canvas-text-pointer-selection";
import { CanvasTextSelectionMarks } from "./canvas-text-selection-marks";

// WARNING: Input offsets count UTF-16 units and character styles count code points. Skip this and kerning after an emoji hits the wrong letter (2026-12).
const toCharacterIndex = (value: string, offset: number) => {
  return [...value.slice(0, offset)].length;
};

const syncEditingSelection = (editor: Editor, input: HTMLInputElement) => {
  const end = input.selectionEnd ?? input.value.length;
  const start = input.selectionStart ?? input.value.length;

  editor.tools.textEditing.setSelection({
    end: toCharacterIndex(input.value, end),
    start: toCharacterIndex(input.value, start),
  });
};

export const CanvasTextEditor = () => {
  const editor = useEditor();
  const editingNode = useEditorValue((activeEditor) => {
    return activeEditor.nodes.isVisible(activeEditor.tools.textEditing.node)
      ? activeEditor.tools.textEditing.node
      : null;
  });
  const editingFrame = useEditorValue(
    (editor) =>
      editor.tools.textEditing.renderFrame || editor.tools.textEditing.frame
  );
  const editingText = useEditorValue((_, state) => state.editingText);
  const editingNodeId = editingNode?.id;
  const fontFamily = useEditorValue(
    (editor) => editor.tools.textEditing.fontFamily
  );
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
      editor.tools.textEditing.setSelection({
        end: caretIndex,
        start: caretIndex,
      });

      const detachPointer = attachTextPointerSelection(editor, input);
      const beforeInput = () => syncEditingSelection(editor, input);
      input.addEventListener("beforeinput", beforeInput);
      const timeoutId = window.setTimeout(() => {
        ignoreInitialBlurRef.current = false;
      }, 0);

      return () => {
        detachPointer();
        input.removeEventListener("beforeinput", beforeInput);
        window.clearTimeout(timeoutId);
        ignoreInitialBlurRef.current = false;
        if (inputRef.current === input) {
          inputRef.current = null;
        }
      };
    },
    [editor, editingNodeId]
  );

  // WARNING: An input's select event only fires on release. Without selectionchange the highlight stops following a drag (2026-12).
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
          const nextFocus = event.relatedTarget;
          if (
            ignoreInitialBlurRef.current ||
            (nextFocus instanceof Element &&
              nextFocus.closest("[data-keeps-text-editing]"))
          ) {
            return;
          }

          editor.tools.textEditing.finalize();
        }}
        onChange={(event) => {
          const { value, selectionStart } = event.currentTarget;
          const { inputType } = event.nativeEvent as InputEvent;
          editor.tools.textEditing.setText(value, {
            caret: toCharacterIndex(value, selectionStart ?? value.length),
            history:
              inputType === "historyUndo"
                ? "undo"
                : inputType === "historyRedo"
                  ? "redo"
                  : undefined,
          });
          updateSelectionRange(event.currentTarget);
        }}
        onClick={syncSelectionRange}
        onKeyDown={(event) => {
          updateSelectionRange(event.currentTarget);
          if (editor.tools.textEditing.handleKeyDown(event)) {
            return;
          }

          if (event.key === "Enter") {
            event.preventDefault();
            editor.tools.textEditing.finalize();
            return;
          }

          if (event.key === "Escape") {
            event.preventDefault();
            editor.tools.textEditing.finalize();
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
