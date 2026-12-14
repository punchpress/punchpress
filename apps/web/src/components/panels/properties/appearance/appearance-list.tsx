import type { AppearanceList as AppearanceListId } from "@punchpress/engine";
import { MAX_APPEARANCE_LAYERS } from "@punchpress/punch-schema";
import { useMemo } from "react";
import { PlusIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";
import { SortableList } from "@/components/ui/sortable-list";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { Section } from "../field-primitives";
import { AppearanceListContext } from "./appearance-context";

const LIST_TITLES = { fills: "Fill", strokes: "Stroke" };

export const AppearanceListSection = ({
  children,
  list,
}: {
  children: (layerId: string) => React.ReactNode;
  list: AppearanceListId;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const layerIds = useEditorValue((editor, state) => {
    return editor.appearance.getLayerIds(list, state.selectedNodeIds);
  });
  const displayIds = useMemo(() => [...layerIds].reverse(), [layerIds]);
  const context = useMemo(() => ({ list }), [list]);
  const title = LIST_TITLES[list];

  return (
    <AppearanceListContext.Provider value={context}>
      <Section
        actions={
          <Button
            aria-label={`Add ${title.toLowerCase()}`}
            disabled={layerIds.length >= MAX_APPEARANCE_LAYERS}
            onClick={() => {
              if (list === "fills") {
                editor.appearance.addFill();
              } else {
                editor.appearance.addStroke();
              }
            }}
            size="icon-field"
            variant="ghost"
          >
            <Icon icon={PlusIcon} size={14} strokeWidth={1.8} />
          </Button>
        }
        data-testid={`appearance-${list}`}
        title={title}
      >
        {displayIds.length > 0 ? (
          <SortableList
            items={displayIds}
            onMove={({ activeId, overId }) => {
              const slot = editor.appearance.getLayer(list, activeId)?.slot;
              const target = editor.appearance.getLayer(list, overId)?.slot;

              if (slot && target) {
                editor.appearance.moveLayer(slot, target.index);
              }
            }}
          >
            {displayIds.map((layerId) => children(layerId))}
          </SortableList>
        ) : null}
      </Section>
    </AppearanceListContext.Provider>
  );
};
