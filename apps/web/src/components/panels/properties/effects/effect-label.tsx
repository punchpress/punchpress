import type { Effect } from "@punchpress/engine";
import { cn } from "@/lib/utils";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { useEffectValue } from "./use-effect-controls";

const pixels = (value: number) => `${Math.round(value)} px`;

// Recipes resolve to ordinary effects. Name the live result so editing
// offsets, blurring or reordering rows never leaves a stale preset name.
const nameDepth = (effect: Effect, effects: readonly Effect[]) => {
  const depths = effects.filter((item) => item.kind === "extrude");
  const other = depths.find((item) => item.id !== effect.id);
  if (
    depths.length !== 2 ||
    !other ||
    effect.x * other.x + effect.y * other.y <= 0
  ) {
    return "Extrude";
  }
  const delta = Math.hypot(effect.x, effect.y) - Math.hypot(other.x, other.y);
  if (!delta) {
    return "Extrude";
  }
  return delta > 0 ? "Far extrusion" : "Near extrusion";
};

const describeEffect = (effect: Effect, effects: readonly Effect[]) => {
  const distance = Math.hypot(effect.x, effect.y);
  if (effect.kind === "extrude") {
    return { name: nameDepth(effect, effects), value: pixels(distance) };
  }
  if (!effect.blur) {
    return { name: "Hard shadow", value: pixels(distance) };
  }
  if (!distance) {
    return { name: "Glow", value: pixels(effect.blur) };
  }
  return {
    name: "Soft shadow",
    value: pixels(effect.blur),
  };
};

export const EffectLabel = ({ effectId }: { effectId: string }) => {
  const label = useEditorValue((editor, state) => {
    const { effects } = editor.getSelectionEffects(state.selectedNodeIds);
    const effect = effects.find((item) => item.id === effectId);
    return effect ? describeEffect(effect, effects) : null;
  }) as ReturnType<typeof describeEffect> | null;
  const effect = useEffectValue(effectId, (item) => item);
  if (!(effect && label)) {
    return null;
  }
  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2 pe-1",
        !effect.enabled && "opacity-45"
      )}
    >
      <EffectPreview effect={effect} />
      <span className="truncate">{label.name}</span>
      <span className="ms-auto shrink-0 font-normal text-muted-foreground tabular-nums">
        {label.value}
      </span>
    </span>
  );
};

// A neutral face makes the direction and edge of each treatment visible
// independently of the selected artwork and the panel theme.
const EffectPreview = ({ effect }: { effect: Effect }) => {
  const { color, opacity, x, y } = effect;
  const length = Math.hypot(x, y);
  const distance = length ? Math.min(5, 2 + Math.log2(length + 1) * 0.45) : 0;
  const dx = length ? (distance * x) / length : 0;
  const dy = length ? (distance * y) / length : 0;
  const steps = effect.kind === "extrude" ? 8 : 1;
  const blur = effect.kind === "drop-shadow" && effect.blur ? 3 : 0;
  const shadows = Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    return `${dx * t}px ${dy * t}px ${blur}px ${blur ? 1 : 0}px ${color}`;
  });
  return (
    <span
      aria-hidden="true"
      className="relative grid size-6 shrink-0 place-items-center"
    >
      <span
        className="relative size-[14px] rounded-[3px]"
        style={{ transform: `translate(${-dx / 2}px,${-dy / 2}px)` }}
      >
        <span
          className="absolute inset-0 rounded-[inherit]"
          style={{
            backgroundColor: color,
            boxShadow: shadows.join(", "),
            opacity,
          }}
        />
        <span className="absolute inset-0 rounded-[inherit] bg-white ring-1 ring-black/15" />
      </span>
    </span>
  );
};
