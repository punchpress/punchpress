import { useState } from "react";
import { ToolDock } from "@/components/layouts/studio/studio-tool-rail";
import { Button } from "@/components/ui/button";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Slider, type SliderValue } from "@/components/ui/slider";
import { audition } from "@/sound/interface-audio";
import { SoundSettings } from "@/sound/sound-settings";
export const Example = () => {
  const [range, setRange] = useState<SliderValue>([20, 80]);
  const [amount, setAmount] = useState(50);
  return (
    <div className="grid w-full min-w-0 max-w-xl gap-7">
      <ToolDock />
      <SoundSettings />
      <div className="grid grid-cols-3 gap-2">
        {(["click", "clack", "ratchet"] as const).map((cue) => (
          <Button
            className="capitalize"
            key={cue}
            onClick={() => audition(cue)}
            size="toolbar"
            variant="outline"
          >
            {cue}
          </Button>
        ))}
      </div>
      <Slider
        label="Range"
        max={100}
        min={0}
        onChange={setRange}
        value={range}
      />
      <ScrubSlider
        ariaLabel="Scrub to test"
        max={100}
        min={0}
        onValueChange={setAmount}
        value={amount}
      />
    </div>
  );
};
