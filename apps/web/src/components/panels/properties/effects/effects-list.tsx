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
    return editor.appearance.effects.getIds(state.selectedNodeIds);
  });

  if (ids.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-(--field-gap)">
      <SortableList
        items={ids}
        onMove={({ activeId, overId }) => {
          const index = editor.appearance.effects.get(activeId)?.index;
          const toIndex = editor.appearance.effects.get(overId)?.index;

          if (index !== undefined && toIndex !== undefined) {
            editor.appearance.effects.move(index, toIndex);
          }
        }}
      >
        {ids.map((effectId) => children(effectId))}
      </SortableList>
    </div>
  );
};
