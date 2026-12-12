import { useRef } from "react";
import { MuteIcon, SoundIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { audition, setVolume, useVolume } from "./interface-audio";
export function SoundSettings() {
  const volume = useVolume();
  const previous = useRef(35);
  const Icon = volume ? SoundIcon : MuteIcon;
  return (
    <div className="flex flex-wrap items-center gap-3 text-(length:--chrome-text)">
      <Button
        aria-label="Interface sounds"
        aria-pressed={volume > 0}
        onClick={() => {
          if (volume) {
            previous.current = volume;
          }
          setVolume(volume ? 0 : previous.current);
          if (!volume) {
            audition("click");
          }
        }}
        size="icon-toolbar"
        variant="outline"
      >
        <Icon />
      </Button>
      <span className="mr-auto font-medium">Interface sounds</span>
      <div className="w-32">
        <Slider
          aria-label="Interface volume"
          max={100}
          min={0}
          onChange={(next: unknown) => {
            if (typeof next === "number") {
              setVolume(next);
            }
          }}
          showValue={false}
          value={volume}
        />
      </div>
      <span className="text-muted-foreground w-8 text-right tabular-nums">
        {volume ? `${volume}%` : "Off"}
      </span>
    </div>
  );
}
