import { useCallback, useRef } from "react";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { ColorField, Section } from "./field-primitives";

export const SelectionColorsFields = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const fieldIds = useEditorValue((editor, state) => {
    return editor.selection.colors
      .list(state.selectedNodeIds)
      .map((selectionColor: { fieldId: string }) => selectionColor.fieldId);
  });

  if (fieldIds.length === 0) {
    return null;
  }

  return (
    <Section title="Selection colors">
      {fieldIds.map((fieldId: string) => {
        return <SelectionColorRow fieldId={fieldId} key={fieldId} />;
      })}
    </Section>
  );
};

const SelectionColorRow = ({ fieldId }: { fieldId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesRow);
  const editor = useEditor();
  const selectionColor = useEditorValue((editor, state) => {
    const color = editor.selection.colors
      .list(state.selectedNodeIds)
      .find(
        (candidate: { fieldId: string; id?: string; value?: string }) =>
          candidate.fieldId === fieldId
      );

    return {
      id: (color?.id as string | undefined) ?? null,
      value: (color?.value as string | undefined) ?? null,
    };
  });
  const previewSessionRef =
    useRef<ReturnType<typeof editor.selection.colors.beginChange>>(null);
  const latestValueRef = useRef(selectionColor.value);

  const finishPreviewSession = useCallback(() => {
    const session = previewSessionRef.current;

    if (!session) {
      return;
    }

    previewSessionRef.current = null;

    if (
      latestValueRef.current === session.baseValue ||
      !latestValueRef.current
    ) {
      editor.selection.colors.cancelChange();
      return;
    }

    editor.selection.colors.commitChange(session, latestValueRef.current);
  }, [editor]);

  const rowRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) {
        return;
      }

      return () => {
        finishPreviewSession();
      };
    },
    [finishPreviewSession]
  );

  const handleInteractionStart = useCallback(() => {
    if (!selectionColor.id) {
      return;
    }

    latestValueRef.current = selectionColor.value;
    previewSessionRef.current = editor.selection.colors.beginChange(
      selectionColor.id
    );
  }, [editor, selectionColor.id, selectionColor.value]);

  const handleChange = useCallback(
    (nextValue: string) => {
      latestValueRef.current = nextValue;

      if (previewSessionRef.current) {
        editor.selection.colors.updateChange(
          previewSessionRef.current,
          nextValue
        );
        return;
      }

      if (!selectionColor.id) {
        return;
      }

      editor.selection.colors.set(selectionColor.id, nextValue);
    },
    [editor, selectionColor.id]
  );

  if (!selectionColor.id) {
    return null;
  }

  return (
    <div className="min-w-0" ref={rowRef}>
      <ColorField
        onChange={handleChange}
        onInteractionEnd={finishPreviewSession}
        onInteractionStart={handleInteractionStart}
        stateKey={`selection-color:${fieldId}`}
        value={selectionColor.value}
      />
    </div>
  );
};
