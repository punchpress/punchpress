import { EffectPicker } from "@/components/panels/properties/effects/effect-picker";

export const Example = () => (
  <div
    className="flex w-56 items-center justify-between rounded-lg border bg-card p-3"
    data-properties-panel=""
  >
    Effects
    <EffectPicker disabled={false} />
  </div>
);
