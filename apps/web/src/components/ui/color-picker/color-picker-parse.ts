import type { MutableRefObject } from "react";
import {
  type ColorChannelKey,
  type ColorFormat,
  clamp01,
  clamp255,
  type HsvColor,
  hslToRgb,
  hsvToRgb,
  oklchToRgb,
  type ParsedColor,
  rgbToHexStr,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch,
} from "./color-picker-math";

const HEX_COLOR_REGEX = /^#?([0-9a-fA-F]{3,8})$/;
const HEX_BODY_REGEX = /^[0-9a-fA-F]{3,8}$/;
const FUNCTION_PARTS_REGEX = /[\s,/]+/;
const RGB_COLOR_REGEX = /^rgba?\(\s*([^)]+)\)$/i;
const HSL_COLOR_REGEX = /^hsla?\(\s*([^)]+)\)$/i;
const OKLCH_COLOR_REGEX = /^oklch\(\s*([^)]+)\)$/i;

const expandShortHex = (hex: string) =>
  hex
    .split("")
    .map((character) => character + character)
    .join("");

const parseHex = (input: string) => {
  const match = input.trim().match(HEX_COLOR_REGEX);
  if (!match) {
    return null;
  }

  let hex = match[1];
  if (hex.length === 3 || hex.length === 4) {
    hex = expandShortHex(hex);
  }

  if (hex.length === 6) {
    return {
      a: 1,
      b: Number.parseInt(hex.slice(4, 6), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      r: Number.parseInt(hex.slice(0, 2), 16),
    };
  }

  if (hex.length === 8) {
    return {
      a: Number.parseInt(hex.slice(6, 8), 16) / 255,
      b: Number.parseInt(hex.slice(4, 6), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      r: Number.parseInt(hex.slice(0, 2), 16),
    };
  }

  return null;
};

const parseFunctionParts = (input: string) =>
  input.split(FUNCTION_PARTS_REGEX).filter(Boolean);

const parseAlphaValue = (alpha: string | undefined) => {
  if (alpha === undefined) {
    return 1;
  }

  if (alpha.endsWith("%")) {
    return Number.parseFloat(alpha) / 100;
  }

  return Number.parseFloat(alpha);
};

const parseRgbColor = (value: string) => {
  const match = value.match(RGB_COLOR_REGEX);
  if (!match) {
    return null;
  }

  const [red, green, blue, alpha] = parseFunctionParts(match[1]);
  const r = Number.parseFloat(red);
  const g = Number.parseFloat(green);
  const b = Number.parseFloat(blue);
  const a = parseAlphaValue(alpha);

  return [r, g, b, a].some(Number.isNaN)
    ? null
    : { a: clamp01(a), b: clamp255(b), g: clamp255(g), r: clamp255(r) };
};

const parseHslColor = (value: string) => {
  const match = value.match(HSL_COLOR_REGEX);
  if (!match) {
    return null;
  }

  const [hue, saturation, lightness, alpha] = parseFunctionParts(match[1]);
  const h = Number.parseFloat(hue);
  const s = saturation?.endsWith("%")
    ? Number.parseFloat(saturation) / 100
    : Number.parseFloat(saturation);
  const l = lightness?.endsWith("%")
    ? Number.parseFloat(lightness) / 100
    : Number.parseFloat(lightness);
  const a = parseAlphaValue(alpha);

  if ([h, s, l, a].some(Number.isNaN)) {
    return null;
  }

  return { ...hslToRgb(h, clamp01(s), clamp01(l)), a: clamp01(a) };
};

const parseOklchColor = (value: string) => {
  const match = value.match(OKLCH_COLOR_REGEX);
  if (!match) {
    return null;
  }

  const [lightness, chroma, hue, alpha] = parseFunctionParts(match[1]);
  const L = lightness?.endsWith("%")
    ? Number.parseFloat(lightness) / 100
    : Number.parseFloat(lightness);
  const C = Number.parseFloat(chroma);
  const H = Number.parseFloat(hue);
  const a = parseAlphaValue(alpha);

  if ([L, C, H, a].some(Number.isNaN)) {
    return null;
  }

  return {
    ...oklchToRgb(clamp01(L), Math.max(0, C), H),
    a: clamp01(a),
  };
};

export const parseColor = (input: string | null | undefined) => {
  const value = input?.trim();
  if (!value) {
    return null;
  }

  if (value.startsWith("#") || HEX_BODY_REGEX.test(value)) {
    return parseHex(value);
  }

  return parseRgbColor(value) ?? parseHslColor(value) ?? parseOklchColor(value);
};

export const buildParsed = (
  h: number,
  s: number,
  v: number,
  a: number
): ParsedColor => {
  const { r, g, b } = hsvToRgb(h, s, v);
  const hsl = rgbToHsl(r, g, b);
  const oklch = rgbToOklch(r, g, b);
  const hex = rgbToHexStr(r, g, b, a);
  const alpha = Number(a.toFixed(3));

  return {
    a,
    b: Math.round(b),
    g: Math.round(g),
    h,
    hex,
    hsl:
      a >= 1
        ? `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`
        : `hsla(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%, ${alpha})`,
    oklch:
      a >= 1
        ? `oklch(${(oklch.L * 100).toFixed(1)}% ${oklch.C.toFixed(3)} ${oklch.H.toFixed(1)})`
        : `oklch(${(oklch.L * 100).toFixed(1)}% ${oklch.C.toFixed(3)} ${oklch.H.toFixed(1)} / ${alpha})`,
    r: Math.round(r),
    rgb:
      a >= 1
        ? `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
        : `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`,
    s,
    v,
  };
};

export const formatValueByFormat = (
  parsed: ParsedColor,
  format: ColorFormat
) => {
  switch (format) {
    case "hex":
      return parsed.hex;
    case "rgb":
      return parsed.rgb;
    case "hsl":
      return parsed.hsl;
    case "oklch":
      return parsed.oklch;
    default:
      return parsed.hex;
  }
};

export const parsedToHsv = (
  value: string | null | undefined,
  fallback: string
): HsvColor => {
  const parsed = parseColor(value) ??
    parseColor(fallback) ?? {
      a: 1,
      b: 255,
      g: 255,
      r: 255,
    };
  const hsv = rgbToHsv(parsed.r, parsed.g, parsed.b);

  return {
    a: parsed.a,
    h: hsv.s === 0 ? 0 : hsv.h,
    s: hsv.s,
    v: hsv.v,
  };
};

export const RGB_CHANNELS = new Set<ColorChannelKey>(["b", "g", "r"]);
export const HSL_CHANNELS = new Set<ColorChannelKey>(["h", "l", "s"]);

export const getRgbChannelColor = (
  channel: ColorChannelKey,
  value: string,
  parsed: ParsedColor
) => ({
  a: parsed.a,
  b: channel === "b" ? Number(value) : parsed.b,
  g: channel === "g" ? Number(value) : parsed.g,
  r: channel === "r" ? Number(value) : parsed.r,
});

export const getHslChannelColor = (
  channel: ColorChannelKey,
  value: string,
  parsed: ParsedColor
) => {
  const hsl = rgbToHsl(parsed.r, parsed.g, parsed.b);

  return {
    ...hslToRgb(
      channel === "h" ? Number(value) : hsl.h,
      channel === "s" ? Number(value) / 100 : hsl.s,
      channel === "l" ? Number(value) / 100 : hsl.l
    ),
    a: parsed.a,
  };
};

export const getOklchChannelColor = (
  channel: ColorChannelKey,
  value: string,
  parsed: ParsedColor,
  oklchHueRef: MutableRefObject<number | null>
) => {
  const currentOklch = rgbToOklch(parsed.r, parsed.g, parsed.b);
  const baseHue = oklchHueRef.current ?? currentOklch.H;
  const L = channel === "L" ? Number(value) / 100 : currentOklch.L;
  const C = channel === "C" ? Number(value) : currentOklch.C;
  const H = channel === "H" ? Number(value) : baseHue;

  oklchHueRef.current = H;
  return { ...oklchToRgb(L, C, H), a: parsed.a };
};
