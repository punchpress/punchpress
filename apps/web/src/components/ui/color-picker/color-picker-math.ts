import type { CSSProperties } from "react";

export type ColorFormat = "hex" | "rgb" | "hsl" | "oklch";

export type ColorChannelKey =
  | "C"
  | "H"
  | "L"
  | "alpha"
  | "b"
  | "g"
  | "h"
  | "hex"
  | "l"
  | "r"
  | "s";

export interface ParsedColor {
  a: number;
  b: number;
  g: number;
  h: number;
  hex: string;
  hsl: string;
  oklch: string;
  r: number;
  rgb: string;
  s: number;
  v: number;
}

export interface HsvColor {
  a: number;
  h: number;
  s: number;
  v: number;
}

export const FORMAT_LABELS: Record<ColorFormat, string> = {
  hex: "HEX",
  hsl: "HSL",
  oklch: "OKLCH",
  rgb: "RGB",
};

export const FORMATS = Object.keys(FORMAT_LABELS) as ColorFormat[];

export const CHECKER_BG: CSSProperties = {
  backgroundColor: "var(--color-white)",
  backgroundImage:
    "conic-gradient(var(--color-neutral-200) 0 25%, var(--color-white) 0 50%, var(--color-neutral-200) 0 75%, var(--color-white) 0)",
  backgroundSize: "8px 8px",
};

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
export const clamp255 = (value: number) => Math.max(0, Math.min(255, value));
export const normalizeHue = (value: number) => ((value % 360) + 360) % 360;

export const hsvToRgb = (h: number, s: number, v: number) => {
  const c = v * s;
  const hh = normalizeHue(h) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;

  if (hh < 1) {
    r = c;
    g = x;
  } else if (hh < 2) {
    r = x;
    g = c;
  } else if (hh < 3) {
    g = c;
    b = x;
  } else if (hh < 4) {
    g = x;
    b = c;
  } else if (hh < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const m = v - c;
  return { b: (b + m) * 255, g: (g + m) * 255, r: (r + m) * 255 };
};

export const rgbToHsv = (r: number, g: number, b: number) => {
  const red = clamp255(r) / 255;
  const green = clamp255(g) / 255;
  const blue = clamp255(b) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let h = 0;

  if (delta > 0) {
    if (max === red) {
      h = ((green - blue) / delta) % 6;
    } else if (max === green) {
      h = (blue - red) / delta + 2;
    } else {
      h = (red - green) / delta + 4;
    }
    h *= 60;
  }

  return {
    h: normalizeHue(h),
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
};

export const rgbToHsl = (r: number, g: number, b: number) => {
  const red = clamp255(r) / 255;
  const green = clamp255(g) / 255;
  const blue = clamp255(b) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (delta > 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === red) {
      h = ((green - blue) / delta) % 6;
    } else if (max === green) {
      h = (blue - red) / delta + 2;
    } else {
      h = (red - green) / delta + 4;
    }
    h *= 60;
  }

  return { h: normalizeHue(h), l, s };
};

export const hslToRgb = (h: number, s: number, l: number) => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hh = normalizeHue(h) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;

  if (hh < 1) {
    r = c;
    g = x;
  } else if (hh < 2) {
    r = x;
    g = c;
  } else if (hh < 3) {
    g = c;
    b = x;
  } else if (hh < 4) {
    g = x;
    b = c;
  } else if (hh < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const m = l - c / 2;
  return { b: (b + m) * 255, g: (g + m) * 255, r: (r + m) * 255 };
};

const srgbToLinear = (value: number) => {
  const channel = clamp255(value) / 255;
  return channel <= 0.040_45
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
};

const linearToSrgb = (value: number) => {
  const channel =
    value <= 0.003_130_8 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
  return clamp01(channel) * 255;
};

const linearRgbToOklab = (r: number, g: number, b: number) => {
  const l = 0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_992_9 * b;
  const m = 0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b;
  const s = 0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b;
  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);

  return {
    L:
      0.210_454_255_3 * lRoot + 0.793_617_785 * mRoot - 0.004_072_046_8 * sRoot,
    a:
      1.977_998_495_1 * lRoot - 2.428_592_205 * mRoot + 0.450_593_709_9 * sRoot,
    b:
      0.025_904_037_1 * lRoot + 0.782_771_766_2 * mRoot - 0.808_675_766 * sRoot,
  };
};

const oklabToLinearRgb = (L: number, a: number, b: number) => {
  const lRoot = L + 0.396_337_777_4 * a + 0.215_803_757_3 * b;
  const mRoot = L - 0.105_561_345_8 * a - 0.063_854_172_8 * b;
  const sRoot = L - 0.089_484_177_5 * a - 1.291_485_548 * b;
  const l = lRoot ** 3;
  const m = mRoot ** 3;
  const s = sRoot ** 3;

  return {
    b: -0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s,
    g: -1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s,
    r: 4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s,
  };
};

export const rgbToOklch = (r: number, g: number, b: number) => {
  const lab = linearRgbToOklab(
    srgbToLinear(r),
    srgbToLinear(g),
    srgbToLinear(b)
  );
  const C = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  let H = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (H < 0) {
    H += 360;
  }
  return { C, H, L: lab.L };
};

export const oklchToRgb = (L: number, C: number, H: number) => {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const rgb = oklabToLinearRgb(L, a, b);

  return {
    b: clamp255(linearToSrgb(rgb.b)),
    g: clamp255(linearToSrgb(rgb.g)),
    r: clamp255(linearToSrgb(rgb.r)),
  };
};

const to2Hex = (value: number) =>
  Math.round(clamp255(value)).toString(16).padStart(2, "0");

export const rgbToHexStr = (r: number, g: number, b: number, a: number) => {
  const base = `#${to2Hex(r)}${to2Hex(g)}${to2Hex(b)}`;
  return a >= 1 ? base : `${base}${to2Hex(a * 255)}`;
};
