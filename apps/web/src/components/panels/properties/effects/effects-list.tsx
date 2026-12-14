import { SortableList } from "@/components/ui/sortable-list";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";

export const EffectsList = ({
  children,
}: {
  children: (effectId: string) => React.ReactNode;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const ids = useEditorValue((editor, state) => {
    return editor.getEffectIds(state.selectedNodeIds);
  });

  if (ids.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-(--field-gap)">
      <SortableList
        items={ids}
        onMove={({ activeId, overId }) => {
          const index = editor.getEffect(activeId)?.index;
          const toIndex = editor.getEffect(overId)?.index;

          if (index !== undefined && toIndex !== undefined) {
            editor.moveEffect(index, toIndex);
          }
        }}
      >
        {ids.map((effectId) => children(effectId))}
      </SortableList>
    </div>
  );
};
