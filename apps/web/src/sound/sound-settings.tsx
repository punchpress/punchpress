import { useRef } from "react";
import { MuteIcon, SoundIcon } from "@/components/icons/status";
import { PreferenceLabel } from "@/components/settings/preference-label";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { audition, setVolume, useVolume } from "./interface-audio";
export function SoundSettings() {
  const volume = useVolume();
  const previous = useRef(35);
  const Icon = volume ? SoundIcon : MuteIcon;
  return (
    <div className="settings-row" data-setting="volume">
      <PreferenceLabel
        name="Interface sounds"
        changed={volume !== 0}
        reset={() => setVolume(0)}
      />
      <div className="flex items-center gap-2">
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
          variant="ghost"
        >
          <Icon />
        </Button>

        <div className="flex-1">
          <Slider
            aria-label="Interface volume"
            trackClassName="h-1 border-0 shadow-none bg-foreground/15"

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
    </div>
  );
}
