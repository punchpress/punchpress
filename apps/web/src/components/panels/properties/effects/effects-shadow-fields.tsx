import { PERF_COUNTERS } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { usePerformanceRenderCounter } from "../../../../performance/use-performance-render-counter";
import { FieldPair, FieldRow } from "../field-primitives";
import { DepthPad } from "./depth-pad";
import { useEffectValue, useUpdateEffect } from "./use-effect-controls";

const OFFSET_RANGE = { max: 10_000, min: -10_000 };
const OFFSET_SCRUB_RANGE = { max: 50, min: -50 };
const BLUR_RANGE = { max: 1000, min: 0 };
const BLUR_SCRUB_RANGE = { max: 50, min: 0 };

const SHADOW_FIELDS = {
  blur: {
    ariaLabel: "Shadow blur",
    history: "edit shadow blur",
    label: "Blur",
    range: BLUR_RANGE,
    scrubRange: BLUR_SCRUB_RANGE,
  },
  x: {
    ariaLabel: "Shadow X",
    history: "edit shadow x",
    label: "X",
    range: OFFSET_RANGE,
    scrubRange: OFFSET_SCRUB_RANGE,
  },
  y: {
    ariaLabel: "Shadow Y",
    history: "edit shadow y",
    label: "Y",
    range: OFFSET_RANGE,
    scrubRange: OFFSET_SCRUB_RANGE,
  },
};

type ShadowProperty = keyof typeof SHADOW_FIELDS;

// Offset and blur of one drop shadow, in the owner's local units. Each field
// subscribes to its own value, so a blur scrub re-renders only the blur
// field. Each scrub is one undo step.
export const EffectsShadowFields = ({ effectId }: { effectId: string }) => {
  const depth = useEffectValue(effectId, (effect) => effect.kind === "extrude");
  return (
    <>
      <FieldPair label="Offset">
        <ShadowField effectId={effectId} property="x" />
        <ShadowField effectId={effectId} property="y" />
      </FieldPair>
      {depth ? (
        <DepthPad effectId={effectId} />
      ) : (
        <ShadowField effectId={effectId} property="blur" />
      )}
    </>
  );
};

const ShadowField = ({
  effectId,
  property,
}: {
  effectId: string;
  property: ShadowProperty;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesField);
  const field = SHADOW_FIELDS[property];
  const isDepth = useEffectValue(
    effectId,
    (effect) => effect.kind === "extrude"
  );
  const history = usePropertyScrubHistory(field.history);
  const updateEffect = useUpdateEffect(effectId);
  const value = useEffectValue(effectId, (effect) => {
    if (property !== "blur") {
      return effect[property];
    }
    return effect.kind === "drop-shadow" ? effect.blur : null;
  });
  if (value === null) {
    return null;
  }

  return (
    <FieldRow label={field.label}>
      <ScrubSlider
        ariaLabel={
          isDepth
            ? field.ariaLabel.replace("Shadow", "Extrude")
            : field.ariaLabel
        }
        max={field.range.max}
        min={field.range.min}
        onScrubEnd={history.onScrubEnd}
        onScrubStart={history.onScrubStart}
        onValueChange={(next) => updateEffect({ [property]: next })}
        scrubMax={Math.max(field.scrubRange.max, value)}
        scrubMin={Math.min(field.scrubRange.min, value)}
        size="field"
        value={value}
      />
    </FieldRow>
  );
};
