import { createDropShadow, createEffectId, type Effect } from "./effect-model";

export const EFFECT_RECIPES = [
  "hard",
  "soft",
  "retro",
  "glow",
  "extrude",
  "bands",
] as const;
export type EffectRecipe = (typeof EFFECT_RECIPES)[number];

// Recipes resolve once. The document, handles, undo and MCP all see the
// same editable primitives, with no preset state to keep in sync.
export const appendEffectRecipe = (
  effects: readonly Effect[],
  recipe: EffectRecipe,
  height: number
) => {
  const next = [...effects];
  const unit = Math.max(1, Math.round(height * 0.08));
  const shadow = (
    color: string,
    x: number,
    y: number,
    blur = 0,
    opacity = 1
  ) => {
    next.push({
      ...createDropShadow(createEffectId(next)),
      color,
      x,
      y,
      blur,
      opacity,
    });
  };
  const depth = (color: string, x: number, y: number) => {
    next.push({
      kind: "extrude",
      enabled: true,
      id: createEffectId(next, "extrude"),
      color,
      x,
      y,
      opacity: 1,
    });
  };
  switch (recipe) {
    case "hard":
      shadow("#000000", unit, unit);
      break;
    case "soft":
      shadow("#000000", 0, unit, unit * 2, 0.55);
      break;
    case "retro":
      shadow("#413682", -unit, unit * 1.6);
      shadow("#f45397", -unit / 2, unit * 0.8);
      break;
    case "glow":
      shadow("#ffb340", 0, 0, unit * 2, 1);
      break;
    case "extrude":
      depth("#6852cf", -unit, unit * 1.5);
      break;
    case "bands":
      depth("#bc3148", -unit, unit * 1.6);
      depth("#ff6848", -unit / 2, unit * 0.8);
      break;
    default:
      break;
  }
  return next;
};
