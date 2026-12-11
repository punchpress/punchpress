import { useState } from "react";
import { ScrubSlider } from "@/components/ui/scrub-slider";

export const Example = () => {
  const [opacity, setOpacity] = useState(72);
  return (
    <div className="grid w-60 gap-3">
      <ScrubSlider
        ariaLabel="Opacity"
        formatValue={(v) => `${v}%`}
        max={100}
        min={0}
        onValueChange={setOpacity}
        value={opacity}
      />
      <div
        className="h-14 rounded-md bg-(--canvas-selected)"
        style={{ opacity: opacity / 100 }}
      />
    </div>
  );
};
