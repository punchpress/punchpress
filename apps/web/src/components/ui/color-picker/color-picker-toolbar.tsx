"use client";

import { useEffect, useState } from "react";
import { PipetteIcon } from "@/components/icons/color";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  CHECKER_BG,
  type ColorFormat,
  FORMAT_LABELS,
  FORMATS,
  rgbToHexStr,
} from "./color-picker-math";
import { parseColor } from "./color-picker-parse";

export function FormatSelect({
  onChange,
  value,
}: {
  onChange: (value: ColorFormat) => void;
  value: ColorFormat;
}) {
  const selectedLabel = FORMAT_LABELS[value];

  return (
    <Select
      onValueChange={(next) => onChange(next as ColorFormat)}
      value={value}
    >
      <SelectTrigger className="w-20 min-w-0" size="field">
        <SelectValue>{() => selectedLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {FORMATS.map((format) => (
          <SelectItem key={format} value={format}>
            {FORMAT_LABELS[format]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface EyeDropperGlobal {
  open(): Promise<{ sRGBHex: string }>;
}

export function EyeDropperButton({
  onPick,
}: {
  onPick: (hex: string) => void;
}) {
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "EyeDropper" in window);
  }, []);

  if (!supported) {
    return null;
  }

  return (
    <button
      aria-label="Pick color from screen"
      className={cn(
        buttonVariants({ size: "icon-field", variant: "ghost" }),
        "text-muted-foreground"
      )}
      onClick={async () => {
        try {
          const EyeDropper = (
            window as unknown as { EyeDropper: new () => EyeDropperGlobal }
          ).EyeDropper;
          const result = await new EyeDropper().open();
          onPick(result.sRGBHex);
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            console.warn("EyeDropper failed to open.", error);
          }
        }
      }}
      type="button"
    >
      <PipetteIcon aria-hidden="true" />
    </button>
  );
}

function ColorTile({ color }: { color: string }) {
  return (
    <span
      className="relative inline-block size-4 shrink-0 overflow-hidden rounded-(--field-swatch-radius)"
      style={CHECKER_BG}
    >
      <span className="absolute inset-0" style={{ backgroundColor: color }} />
    </span>
  );
}

export function SwatchStrip({
  current,
  onPick,
  swatches,
}: {
  current: string;
  onPick: (color: string) => void;
  swatches: string[];
}) {
  const normalizedCurrent = current.toLowerCase();

  return (
    <div className="flex flex-wrap gap-1.5">
      {swatches.map((color) => {
        const normalized = parseColor(color);
        const swatchValue = normalized
          ? rgbToHexStr(normalized.r, normalized.g, normalized.b, normalized.a)
          : color;
        const selected = swatchValue.toLowerCase() === normalizedCurrent;

        return (
          <button
            aria-label={`Select color ${color}`}
            className={cn(
              "rounded-(--field-swatch-radius) outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected && "ring-1 ring-ring ring-offset-1 ring-offset-popover"
            )}
            key={color}
            onClick={() => onPick(color)}
            type="button"
          >
            <ColorTile color={color} />
          </button>
        );
      })}
    </div>
  );
}
