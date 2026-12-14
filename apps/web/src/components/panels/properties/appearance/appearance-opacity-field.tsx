import { useState } from "react";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { FieldRow, Section } from "../field-primitives";
import { NumberField } from "../number-field";

export const AppearanceOpacityField = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const history = usePropertyScrubHistory("edit opacity");
  const [mixedSelectionKey, setMixedSelectionKey] = useState<string | null>(
    null
  );
  const selectionKey = useEditorValue((_editor, state) => {
    return state.selectedNodeIds.join("\0");
  });
  const property = useEditorValue((editor, state) => {
    const opacity = editor.selection.getProperty(
      "opacity",
      state.selectedNodeIds
    );

    return opacity
      ? { isMixed: opacity.isMixed, value: opacity.value as number }
      : null;
  });

  if (property?.isMixed && mixedSelectionKey !== selectionKey) {
    setMixedSelectionKey(selectionKey);
  }

  if (!property) {
    return null;
  }

  const setOpacity = (percent: number) => {
    editor.selection.setProperty("opacity", percent / 100);
  };

  return (
    <Section title="Layer">
      <FieldRow label="Opacity">
        {property.isMixed || mixedSelectionKey === selectionKey ? (
          <NumberField
            min={0}
            onValueChange={(percent) => setOpacity(Math.min(100, percent))}
            placeholder="Mixed"
            value={property.isMixed ? 0 : Math.round(property.value * 100)}
          />
        ) : (
          <ScrubSlider
            ariaLabel="Opacity"
            formatValue={(value) => `${Math.round(value)}%`}
            max={100}
            min={0}
            onScrubEnd={history.onScrubEnd}
            onScrubStart={history.onScrubStart}
            onValueChange={setOpacity}
            size="field"
            value={Math.round(property.value * 100)}
          />
        )}
      </FieldRow>
    </Section>
  );
};
