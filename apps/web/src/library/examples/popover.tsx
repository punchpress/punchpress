import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrubSlider } from "@/components/ui/scrub-slider";

export const Example = () => {
  const [opacity, setOpacity] = useState(85);
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>
        Opacity · {opacity}%
      </PopoverTrigger>
      <PopoverContent className="grid w-52 gap-3">
        <PopoverTitle>Opacity</PopoverTitle>
        <ScrubSlider
          ariaLabel="Opacity"
          max={100}
          min={0}
          onValueChange={setOpacity}
          value={opacity}
        />
      </PopoverContent>
    </Popover>
  );
};
