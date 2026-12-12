"use client";

import { HashIcon } from "@/components/icons/type";
import { AlphaInput, ChannelTooltip, ColorInput } from "./color-input";
import {
  type ColorChannelKey,
  type ColorFormat,
  type ParsedColor,
  rgbToHsl,
  rgbToOklch,
} from "./color-picker-math";

const HASH_PREFIX_REGEX = /^#/;

export function ColorInputsRow({
  format,
  oklchHue,
  onChannelChange,
  parsed,
}: {
  format: ColorFormat;
  oklchHue?: number | null;
  onChannelChange: (key: ColorChannelKey, value: string) => void;
  parsed: ParsedColor;
}) {
  const alpha = Math.round(parsed.a * 100);

  if (format === "hex") {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-(--field-gap)">
        <ChannelTooltip label="Hex">
          <ColorInput
            label="Hex"
            onCommit={(next) =>
              onChannelChange("hex", next.startsWith("#") ? next : `#${next}`)
            }
            prefix={<HashIcon size={11} strokeWidth={1.9} />}
            value={parsed.hex.replace(HASH_PREFIX_REGEX, "").toUpperCase()}
          />
        </ChannelTooltip>
        <AlphaInput
          onCommit={(next) => onChannelChange("alpha", String(next))}
          value={alpha}
        />
      </div>
    );
  }

  if (format === "rgb") {
    return (
      <div className="grid grid-cols-4 gap-(--field-gap)">
        <ChannelTooltip label="Red">
          <ColorInput
            align="center"
            inputMode="numeric"
            label="Red"
            max={255}
            min={0}
            onCommit={(value) => onChannelChange("r", value)}
            value={String(parsed.r)}
          />
        </ChannelTooltip>
        <ChannelTooltip label="Green">
          <ColorInput
            align="center"
            inputMode="numeric"
            label="Green"
            max={255}
            min={0}
            onCommit={(value) => onChannelChange("g", value)}
            value={String(parsed.g)}
          />
        </ChannelTooltip>
        <ChannelTooltip label="Blue">
          <ColorInput
            align="center"
            inputMode="numeric"
            label="Blue"
            max={255}
            min={0}
            onCommit={(value) => onChannelChange("b", value)}
            value={String(parsed.b)}
          />
        </ChannelTooltip>
        <AlphaInput
          onCommit={(next) => onChannelChange("alpha", String(next))}
          value={alpha}
        />
      </div>
    );
  }

  if (format === "hsl") {
    const hsl = rgbToHsl(parsed.r, parsed.g, parsed.b);

    return (
      <div className="grid grid-cols-4 gap-(--field-gap)">
        <ChannelTooltip label="Hue">
          <ColorInput
            align="center"
            inputMode="numeric"
            label="Hue"
            max={360}
            min={0}
            onCommit={(value) => onChannelChange("h", value)}
            value={String(Math.round(hsl.h))}
          />
        </ChannelTooltip>
        <ChannelTooltip label="Saturation">
          <ColorInput
            align="center"
            inputMode="numeric"
            label="Saturation"
            max={100}
            min={0}
            onCommit={(value) => onChannelChange("s", value)}
            value={String(Math.round(hsl.s * 100))}
          />
        </ChannelTooltip>
        <ChannelTooltip label="Lightness">
          <ColorInput
            align="center"
            inputMode="numeric"
            label="Lightness"
            max={100}
            min={0}
            onCommit={(value) => onChannelChange("l", value)}
            value={String(Math.round(hsl.l * 100))}
          />
        </ChannelTooltip>
        <AlphaInput
          onCommit={(next) => onChannelChange("alpha", String(next))}
          value={alpha}
        />
      </div>
    );
  }

  const oklch = rgbToOklch(parsed.r, parsed.g, parsed.b);

  return (
    <div className="grid grid-cols-4 gap-(--field-gap)">
      <ChannelTooltip label="Lightness">
        <ColorInput
          align="center"
          inputMode="numeric"
          label="Lightness"
          max={100}
          min={0}
          onCommit={(value) => onChannelChange("L", value)}
          value={String(Math.round(oklch.L * 100))}
        />
      </ChannelTooltip>
      <ChannelTooltip label="Chroma">
        <ColorInput
          align="center"
          inputMode="decimal"
          label="Chroma"
          max={0.4}
          min={0}
          onCommit={(value) => onChannelChange("C", value)}
          value={oklch.C.toFixed(2)}
        />
      </ChannelTooltip>
      <ChannelTooltip label="Hue">
        <ColorInput
          align="center"
          inputMode="numeric"
          label="Hue"
          max={360}
          min={0}
          onCommit={(value) => onChannelChange("H", value)}
          value={String(Math.round(oklchHue ?? oklch.H))}
        />
      </ChannelTooltip>
      <AlphaInput
        onCommit={(next) => onChannelChange("alpha", String(next))}
        value={alpha}
      />
    </div>
  );
}
