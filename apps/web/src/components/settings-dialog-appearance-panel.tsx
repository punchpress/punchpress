import { useState } from "react";
import { ImageIcon } from "@/components/icons/documents";
import { CheckIcon } from "@/components/icons/editing";
import { GridIcon } from "@/components/icons/navigation";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons/system";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { ToggleGroup, Toggle } from "@/components/ui/toggle-group";
import { setVolume, useVolume } from "@/sound/interface-audio";
import { SoundSettings } from "@/sound/sound-settings";
import {
  navigatorStyles,
  selectionColors,
  useThemePreference,
} from "@/theme/theme-provider";
import { PreferenceLabel } from "./settings/preference-label";
import { SettingsHeader } from "./settings/settings-header";
import { ThemePreview } from "./settings/theme-preview";

const themes = [
  ["system", "System", MonitorIcon],
  ["light", "Light", SunIcon],
  ["dark", "Dark", MoonIcon],
] as const;
export const SettingsDialogAppearancePanel = () => {
  const [preview, setPreview] = useState<
    (typeof selectionColors)[number] | null
  >(null);
  const volume = useVolume();
  const preferences = useThemePreference();
  if (!preferences) return null;
  const {
    theme,
    setTheme,
    selectionColor,
    setSelectionColor,
    navigatorStyle,
    setNavigatorStyle,
  } = preferences;
  return (
    <>
      <SettingsHeader
        title="Appearance"
        action={
          (theme !== "system" ||
            selectionColor !== "Blue" ||
            navigatorStyle !== "Miniature" ||
            volume !== 0) && (
            <Button
              variant="ghost"
              onClick={() => {
                setPreview(null);
                setTheme("system");
                setSelectionColor("Blue");
                setNavigatorStyle("Miniature");
                setVolume(0);
              }}
            >
              Reset to defaults
            </Button>
          )
        }
      />
      <div className="settings-appearance">
        <ThemePreview color={preview ?? selectionColor} />
        <div className="settings-row" data-setting="theme">
          <PreferenceLabel
            name="Theme"
            changed={theme !== "system"}
            reset={() => setTheme("system")}
          />
          <IconSegmentedControl
            className="settings-segments grid-cols-3"
            aria-label="Theme"
            value={[theme]}
            onValueChange={([value]) => {
              const next = themes.find(([id]) => id === value);
              if (next) setTheme(next[0]);
            }}
          >
            {themes.map(([value, label, Icon]) => (
              <IconSegmentedControlItem key={value} value={value}>
                <Icon />
                {label}
              </IconSegmentedControlItem>
            ))}
          </IconSegmentedControl>
        </div>
        <div className="settings-row" data-setting="selection">
          <PreferenceLabel
            name="Selection color"
            changed={selectionColor !== "Blue"}
            reset={() => setSelectionColor("Blue")}
          />
          <ToggleGroup
            aria-label="Selection color"
            value={[selectionColor]}
            className="justify-between px-1"
            onValueChange={([value]) => {
              const next = selectionColors.find((color) => color === value);
              if (next) setSelectionColor(next);
            }}
          >
            {selectionColors.map((color) => (
              <Toggle
                size="icon-field"
                value={color}
                className={"settings-color pp-selection-" + color}

                key={color}
                aria-label={color}
                title={color}

                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setPreview(color);
                }}
                onPointerLeave={() => setPreview(null)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible"))
                    setPreview(color);
                }}
                onBlur={() => setPreview(null)}
              >
                {selectionColor === color && (
                  <CheckIcon strokeWidth={3} className="size-3.5" />
                )}
              </Toggle>
            ))}
          </ToggleGroup>
        </div>
        <div className="settings-row" data-setting="navigator">
          <PreferenceLabel
            name="Navigator"
            changed={navigatorStyle !== "Miniature"}
            reset={() => setNavigatorStyle("Miniature")}
          />
          <IconSegmentedControl
            className="settings-segments grid-cols-2"
            aria-label="Navigator"
            value={[navigatorStyle]}
            onValueChange={([value]) => {
              const next = navigatorStyles.find((style) => style === value);
              if (next) setNavigatorStyle(next);
            }}
          >
            {navigatorStyles.map((style) => (
              <IconSegmentedControlItem key={style} value={style}>
                {style === "Miniature" ? <ImageIcon /> : <GridIcon />}
                {style}
              </IconSegmentedControlItem>
            ))}
          </IconSegmentedControl>
        </div>
        <SoundSettings />
      </div>
    </>
  );
};
