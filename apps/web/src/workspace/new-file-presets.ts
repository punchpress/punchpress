import pages from "@/assets/new-file.webp";
import banner from "@/assets/preset-banner.webp";
import custom from "@/assets/preset-custom.webp";
import merch from "@/assets/preset-merch.webp";
import print from "@/assets/preset-print.webp";
import social from "@/assets/preset-social.webp";
import square from "@/assets/preset-square.webp";

export const CUSTOM = "Custom Size";
export const BLANK = "Blank Canvas";
export const MAX_SIZE = 60000;
export const MAX_COUNT = 10;
export const backgrounds = {
  Transparent: null,
  White: "#ffffff",
  Black: "#000000",
};
export type Background = keyof typeof backgrounds;

const preset = (
  name: string,
  image: string,
  width: number,
  height: number,
  hue = 0
) => ({ name, image, width, height, hue });
const defaultPreset = preset("Amazon Merch", merch, 4500, 5400);
export const presets = [
  defaultPreset,
  preset("Square POD", square, 5000, 5000),
  preset("Art Print", print, 3600, 4800),
  preset("US Letter", pages, 2550, 3300, 55),
  preset("Social Square", social, 1080, 1080),
  preset("Portrait Post", social, 1080, 1350, 42),
  preset("Story", social, 1080, 1920, -35),
  preset("Video Cover", print, 1920, 1080, 160),
  preset("Banner", banner, 3000, 1500),
  preset(CUSTOM, custom, 0, 0),
  preset(BLANK, "", 0, 0),
];

export interface FileSetup {
  preset: string;
  width: number;
  height: number;
  count: number;
  background: Background;
}

const storageKey = "punchpress.new-file";
const initial: FileSetup = {
  preset: defaultPreset.name,
  width: defaultPreset.width,
  height: defaultPreset.height,
  count: 1,
  background: "Transparent",
};
const valid = (n: number, max: number) =>
  Number.isInteger(n) && n >= 1 && n <= max;

export const readFileSetup = (): FileSetup => {
  try {
    const saved = JSON.parse(
      localStorage.getItem(storageKey) ?? "null"
    ) as FileSetup | null;
    if (
      !saved ||
      !valid(saved.width, MAX_SIZE) ||
      !valid(saved.height, MAX_SIZE) ||
      !valid(saved.count, MAX_COUNT) ||
      !Object.hasOwn(backgrounds, saved.background)
    )
      return initial;
    const selected = presets.find((item) => item.name === saved.preset);
    if (!selected) return initial;
    return {
      ...saved,
      width: selected.width || saved.width,
      height: selected.height || saved.height,
    };
  } catch {
    return initial;
  }
};

export const rememberFileSetup = (setup: FileSetup) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(setup));
  } catch {
    return;
  }
};

export const layoutArtboards = ({
  preset: name,
  width,
  height,
  count,
  background,
}: FileSetup) => {
  if (name === BLANK || !valid(width, MAX_SIZE) || !valid(height, MAX_SIZE))
    return [];
  const columns = count < 4 ? count : Math.ceil(Math.sqrt(count * 1.35));
  const gap = Math.max(1, Math.round(Math.min(width, height) * 0.08));
  const base = name === CUSTOM ? "Custom" : name;
  return Array.from({ length: count }, (_, index) => ({
    x: (index % columns) * (width + gap),
    y: Math.floor(index / columns) * (height + gap),
    background: backgrounds[background],
    width,
    height,
    name: count === 1 ? base : base + " " + (index + 1),
  }));
};
