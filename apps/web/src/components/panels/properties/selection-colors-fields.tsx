import { memo, useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { ColorField, Section } from "./field-primitives";

const colorPageSize = 12;

export const SelectionColorsFields = () => {
  const [limit, setLimit] = useState(colorPageSize);
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const selectionColors = useEditorValue((editor, state) => {
    return editor.selection.colors.list(state.selectedNodeIds);
  });

  if (selectionColors.length === 0) {
    return null;
  }

  return (
    <Section title="Selection colors">
      {selectionColors.slice(0, limit).map((selectionColor, index) => {
        return (
          <SelectionColorRow
            colorId={selectionColor.id}
            fieldId={selectionColor.fieldId}
            key={index}
            value={selectionColor.value}
          />
        );
      })}
      {selectionColors.length > colorPageSize && (
        <Button
          variant="secondary"
          size="field"
          onClick={() =>
            setLimit(
              limit < selectionColors.length
                ? limit + colorPageSize
                : colorPageSize
            )
          }
        >
          {limit < selectionColors.length
            ? `Show ${Math.min(colorPageSize, selectionColors.length - limit)} more`
            : "Show fewer colors"}
        </Button>
      )}
    </Section>
  );
};

const SelectionColorRowComponent = ({
  colorId,
  fieldId,
  value,
}: {
  colorId: string;
  fieldId: string;
  value: string;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesRow);
  const editor = useEditor();
  const previewSessionRef =
    useRef<ReturnType<typeof editor.selection.colors.beginChange>>(null);
  const latestValueRef = useRef<string | null>(value);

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
    latestValueRef.current = value;
    previewSessionRef.current = editor.selection.colors.beginChange(colorId);
  }, [colorId, editor, value]);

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

      editor.selection.colors.set(colorId, nextValue);
    },
    [colorId, editor]
  );

  return (
    <div className="min-w-0" ref={rowRef}>
      <ColorField
        onChange={handleChange}
        onInteractionEnd={finishPreviewSession}
        onInteractionStart={handleInteractionStart}
        stateKey={`selection-color:${fieldId}`}
        value={value}
      />
    </div>
  );
};

const SelectionColorRow = memo(SelectionColorRowComponent);
