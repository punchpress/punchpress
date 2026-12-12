import { PERF_COUNTERS } from "@punchpress/engine";
import { parseColor } from "@punchpress/punch-schema";
import { DeleteIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { Button } from "@/components/ui/button";
import { SortableItem } from "@/components/ui/sortable-list";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../../editor-react/use-editor";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { formatColorWithOpacity } from "../appearance/appearance-paint-swatch";
import { ColorField, FieldRow } from "../field-primitives";
import { LayerRow } from "../layer-row";
import { EffectLabel } from "./effect-label";
import {
  useEffectIndex,
  useEffectValue,
  useUpdateEffect,
} from "./use-effect-controls";

// One effect row: drag handle, visibility, shadow color with opacity, remove.
// Kind-specific `details` open in the row's settings popover. The row chrome
// subscribes to visibility only; the color and fields subscribe to their own
// values.
export const EffectsItem = ({
  details,
  effectId,
}: {
  details?: React.ReactNode;
  effectId: string;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesRow);
  const editor = useEditor();
  const kind = useEffectValue(effectId, (effect) => effect.kind);
  const enabled = useEffectValue(effectId, (effect) => effect.enabled);
  const resolveIndex = useEffectIndex(effectId);
  const updateEffect = useUpdateEffect(effectId);

  if (enabled === null) {
    return null;
  }

  return (
    <SortableItem id={effectId}>
      {({ dragHandleProps, isDragging, itemStyle, setItemRef }) => (
        <LayerRow.Root
          className={cn("py-0.5", isDragging && "opacity-60")}
          data-effect-id={effectId}
          data-testid="effects-item"
          ref={setItemRef}
          style={itemStyle}
        >
          <LayerRow.Header>
            <LayerRow.DragHandle
              aria-label="Reorder effect"
              {...dragHandleProps}
            />
            <Button
              aria-label={enabled ? "Hide effect" : "Show effect"}
              aria-pressed={enabled}
              className="shrink-0"
              onClick={() => updateEffect({ enabled: !enabled })}
              render={undefined}
              size="icon-field"
              variant="ghost"
            >
              <Icon
                icon={enabled ? VisibleIcon : HiddenIcon}
                size={14}
                strokeWidth={1.8}
              />
            </Button>
            <LayerRow.Settings
              summary={<EffectLabel effectId={effectId} />}
              title={kind === "extrude" ? "Extrude" : "Shadow"}
            >
              <FieldRow label="Color">
                <EffectColorField effectId={effectId} />
              </FieldRow>
              {details}
            </LayerRow.Settings>
            <Button
              aria-label="Remove effect"
              className="shrink-0"
              onClick={() => {
                const index = resolveIndex();

                if (index !== null) {
                  editor.removeEffect(index);
                }
              }}
              render={undefined}
              size="icon-field"
              variant="ghost"
            >
              <Icon icon={DeleteIcon} size={14} strokeWidth={1.8} />
            </Button>
          </LayerRow.Header>
        </LayerRow.Root>
      )}
    </SortableItem>
  );
};

const EffectColorField = ({ effectId }: { effectId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesField);
  const history = usePropertyScrubHistory("edit shadow color");
  const updateEffect = useUpdateEffect(effectId);
  const color = useEffectValue(effectId, (effect) => {
    return formatColorWithOpacity(effect.color, effect.opacity);
  });

  return (
    <ColorField
      onChange={(value) => {
        const parsed = parseColor(value);

        if (parsed) {
          updateEffect({ color: parsed.color, opacity: parsed.opacity });
        }
      }}
      onInteractionEnd={history.onScrubEnd}
      onInteractionStart={history.onScrubStart}
      placeholder={undefined}
      stateKey={`effect-${effectId}`}
      value={color}
    />
  );
};
