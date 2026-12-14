import { DeleteIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { Button } from "@/components/ui/button";
import { SortableItem } from "@/components/ui/sortable-list";
import { cn } from "@/lib/utils";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../../editor-react/use-editor";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { LayerRow } from "../layer-row";
import {
  useAppearanceLayerSlot,
  useAppearanceLayerValue,
  useAppearanceList,
  useUpdateAppearanceLayer,
} from "./appearance-context";
import { AppearancePaintSwatch } from "./appearance-paint-swatch";

export const AppearanceItem = ({
  children,
  details,
  layerId,
}: {
  children?: React.ReactNode;
  details?: React.ReactNode;
  layerId: string;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesRow);
  const editor = useEditor();
  const list = useAppearanceList();
  const enabled = useAppearanceLayerValue(layerId, (layer) => layer.enabled);
  const resolveSlot = useAppearanceLayerSlot(layerId);
  const updateLayer = useUpdateAppearanceLayer(layerId);

  if (enabled === null) {
    return null;
  }

  const label = list === "fills" ? "fill" : "stroke";

  return (
    <SortableItem id={layerId}>
      {({ dragHandleProps, isDragging, itemStyle, setItemRef }) => (
        <LayerRow.Root
          className={cn(isDragging && "opacity-60")}
          data-layer-id={layerId}
          data-testid={`appearance-${list}-item`}
          ref={setItemRef}
          style={itemStyle}
        >
          <LayerRow.Header>
            <LayerRow.DragHandle
              aria-label={`Reorder ${label}`}
              {...dragHandleProps}
            />
            <Button
              aria-label={enabled ? `Hide ${label}` : `Show ${label}`}
              aria-pressed={enabled}
              onClick={() => updateLayer({ enabled: !enabled })}
              size="icon-field"
              variant="ghost"
            >
              <Icon
                icon={enabled ? VisibleIcon : HiddenIcon}
                size={14}
                strokeWidth={1.8}
              />
            </Button>
            <div className={cn("min-w-0 flex-1", !enabled && "opacity-50")}>
              <AppearancePaintSwatch layerId={layerId} />
            </div>
            {details ? (
              <LayerRow.Settings title={list === "fills" ? "Fill" : "Stroke"}>
                {details}
              </LayerRow.Settings>
            ) : null}
            <Button
              aria-label={`Remove ${label}`}
              onClick={() => {
                const slot = resolveSlot();

                if (slot) {
                  editor.appearance.removeLayer(slot);
                }
              }}
              size="icon-field"
              variant="ghost"
            >
              <Icon icon={DeleteIcon} size={14} strokeWidth={1.8} />
            </Button>
          </LayerRow.Header>
          <LayerRow.Fields>{children}</LayerRow.Fields>
        </LayerRow.Root>
      )}
    </SortableItem>
  );
};
