import { useState } from "react";
import {
  Slider,
  SliderComfortable,
  type SliderValue,
} from "@/components/ui/slider";

export const Example = () => {
  const [size, setSize] = useState<SliderValue>(48);
  const [range, setRange] = useState<SliderValue>([18, 84]);
  const [flow, setFlow] = useState(60);
  return (
    <div className="grid w-64 gap-5">
      <Slider label="Size" max={100} min={0} onChange={setSize} value={size} />
      <Slider
        label="Range"
        max={100}
        min={0}
        onChange={setRange}
        value={range}
      />
      <SliderComfortable
        label="Flow"
        max={100}
        min={0}
        onChange={setFlow}
        value={flow}
      />
    </div>
  );
};
