"use client";

import {
  forwardRef,
  type HTMLAttributes,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import {
  AlphaSlider,
  HueSlider,
  SaturationSquare,
} from "./color-picker-controls";
import {
  EyeDropperButton,
  FormatSelect,
  SwatchStrip,
} from "./color-picker-toolbar";
import { ColorInputsRow } from "./color-picker-inputs";
import {
  type ColorChannelKey,
  type ColorFormat,
  clamp01,
  hsvToRgb,
  normalizeHue,
  type ParsedColor,
  rgbToHsv,
} from "./color-picker-math";
import {
  buildParsed,
  formatValueByFormat,
  getHslChannelColor,
  getOklchChannelColor,
  getRgbChannelColor,
  HSL_CHANNELS,
  parseColor,
  parsedToHsv,
  RGB_CHANNELS,
} from "./color-picker-parse";

interface ColorPickerProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  defaultFormat?: ColorFormat;
  defaultValue?: string;
  format?: ColorFormat;
  hideEyedropper?: boolean;
  onFormatChange?: (format: ColorFormat) => void;
  onValueChange?: (value: string, parsed: ParsedColor) => void;
  swatches?: string[];
  value?: string | null;
}

const PANEL_WIDTH = 232;

const ColorPicker = forwardRef<HTMLDivElement, ColorPickerProps>(
  (
    {
      className,
      defaultFormat = "hex",
      defaultValue = "#ffffff",
      format,
      hideEyedropper = false,
      onFormatChange,
      onValueChange,
      swatches,
      value,
      ...props
    },
    ref
  ) => {
    const isFormatControlled = format !== undefined;
    const isValueControlled = value !== undefined;
    const [internalFormat, setInternalFormat] = useState(defaultFormat);
    const [internalValue, setInternalValue] = useState(defaultValue);
    const currentFormat = isFormatControlled ? format : internalFormat;
    const currentValue = isValueControlled ? value : internalValue;
    const [hsv, setHsv] = useState(() =>
      parsedToHsv(currentValue, defaultValue)
    );
    const hsvRef = useRef(hsv);
    hsvRef.current = hsv;
    const lastEmittedValueRef = useRef<string | null>(null);
    const oklchHueRef = useRef<number | null>(null);

    useEffect(() => {
      if (!isValueControlled) {
        return;
      }

      if (currentValue === lastEmittedValueRef.current) {
        lastEmittedValueRef.current = null;
        return;
      }

      setHsv(parsedToHsv(currentValue, defaultValue));
    }, [currentValue, defaultValue, isValueControlled]);

    const parsed = useMemo(
      () => buildParsed(hsv.h, hsv.s, hsv.v, hsv.a),
      [hsv.a, hsv.h, hsv.s, hsv.v]
    );

    const emit = useCallback(
      (nextHsv: typeof hsv, nextFormat = currentFormat) => {
        const nextParsed = buildParsed(
          nextHsv.h,
          nextHsv.s,
          nextHsv.v,
          nextHsv.a
        );
        const formatted = formatValueByFormat(nextParsed, nextFormat);

        if (isValueControlled) {
          lastEmittedValueRef.current = formatted;
        } else {
          setInternalValue(formatted);
        }

        onValueChange?.(formatted, nextParsed);
      },
      [currentFormat, isValueControlled, onValueChange]
    );

    const updateHsv = useCallback(
      (changes: Partial<typeof hsv>) => {
        const previous = hsvRef.current;
        const next = {
          a: clamp01(changes.a ?? previous.a),
          h: normalizeHue(changes.h ?? previous.h),
          s: clamp01(changes.s ?? previous.s),
          v: clamp01(changes.v ?? previous.v),
        };
        hsvRef.current = next;
        setHsv(next);
        emit(next);
      },
      [emit]
    );

    const handleParsedColor = useCallback(
      (nextColor: { a: number; b: number; g: number; r: number }) => {
        const nextHsv = rgbToHsv(nextColor.r, nextColor.g, nextColor.b);
        const next = {
          a: clamp01(nextColor.a),
          h: nextHsv.s === 0 ? hsv.h : nextHsv.h,
          s: nextHsv.s,
          v: nextHsv.v,
        };

        setHsv(next);
        emit(next);
      },
      [emit, hsv.h]
    );

    const handleStringCommit = useCallback(
      (input: string) => {
        const nextColor = parseColor(input);
        if (nextColor) {
          oklchHueRef.current = null;
          handleParsedColor(nextColor);
        }
      },
      [handleParsedColor]
    );

    const handleFormatChange = useCallback(
      (nextFormat: ColorFormat) => {
        if (!isFormatControlled) {
          setInternalFormat(nextFormat);
        }
        onFormatChange?.(nextFormat);
        emit(hsv, nextFormat);
      },
      [emit, hsv, isFormatControlled, onFormatChange]
    );

    const handleChannelChange = useCallback(
      (channel: ColorChannelKey, nextValue: string) => {
        if (channel === "hex") {
          handleStringCommit(nextValue);
          return;
        }

        if (channel === "alpha") {
          updateHsv({ a: clamp01(Number(nextValue) / 100) });
          return;
        }

        if (RGB_CHANNELS.has(channel)) {
          handleParsedColor(getRgbChannelColor(channel, nextValue, parsed));
          return;
        }

        if (HSL_CHANNELS.has(channel)) {
          handleParsedColor(getHslChannelColor(channel, nextValue, parsed));
          return;
        }

        handleParsedColor(
          getOklchChannelColor(channel, nextValue, parsed, oklchHueRef)
        );
      },
      [handleParsedColor, handleStringCommit, parsed, updateHsv]
    );

    const solid = hsvToRgb(hsv.h, hsv.s, hsv.v);
    const solidColor = `rgb(${Math.round(solid.r)}, ${Math.round(solid.g)}, ${Math.round(solid.b)})`;

    return (
      <div
        className={cn("flex flex-col gap-2", className)}
        data-slot="color-picker"
        ref={ref}
        style={{ width: PANEL_WIDTH }}
        {...props}
      >
        <SaturationSquare
          h={hsv.h}
          onChange={(s, v) => updateHsv({ s, v })}
          s={hsv.s}
          v={hsv.v}
        />

        <div className="grid gap-1.5">
          <HueSlider h={hsv.h} onChange={(h) => updateHsv({ h })} />
          <AlphaSlider
            a={hsv.a}
            onChange={(a) => updateHsv({ a })}
            solidColor={solidColor}
          />
        </div>

        <div className="flex items-center justify-between gap-(--field-gap)">
          <FormatSelect onChange={handleFormatChange} value={currentFormat} />
          {hideEyedropper ? null : (
            <EyeDropperButton onPick={handleStringCommit} />
          )}
        </div>

        <ColorInputsRow
          format={currentFormat}
          oklchHue={oklchHueRef.current}
          onChannelChange={handleChannelChange}
          parsed={parsed}
        />

        {swatches?.length ? (
          <SwatchStrip
            current={parsed.hex}
            onPick={handleStringCommit}
            swatches={swatches}
          />
        ) : null}
      </div>
    );
  }
);

ColorPicker.displayName = "ColorPicker";

export {
  ColorPicker,
  type ColorFormat,
  type ColorPickerProps,
  type ParsedColor,
};
