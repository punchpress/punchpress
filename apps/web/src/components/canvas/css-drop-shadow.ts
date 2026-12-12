import type { EffectPresentation } from "@punchpress/engine";
import { toRgb } from "@punchpress/punch-schema";

export const getCssDropShadow = ({ effects }: EffectPresentation) => {
  if (effects.length !== 1) {
    return null;
  }

  const [{ blur, color, opacity, x, y }] = effects;
  const { b, g, r } = toRgb(color);

  return `drop-shadow(${x}px ${y}px ${blur / 2}px rgba(${r}, ${g}, ${b}, ${opacity}))`;
};
