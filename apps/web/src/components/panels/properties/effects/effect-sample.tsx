import {
  appendEffectRecipe,
  buildAppearanceObjects,
  createSolidAppearance,
  type Effect,
  type EffectRecipe,
  getLeafEffectPresentation,
} from "@punchpress/engine";
import { useId } from "react";
import { CanvasAppearanceObjects } from "../../../canvas/canvas-node/canvas-appearance-objects";
import { CanvasEffectOwner } from "../../../canvas/canvas-node/canvas-effect-owner";

const sample = {
  bbox: { minX: 0, minY: 0, maxX: 100, maxY: 100, width: 100, height: 100 },
  paths: [
    {
      key: "sample",
      d: "M38 0H66L100 100H75L69 80H31L24 100H0ZM50 19L37 60H63Z",
      fillRule: "evenodd" as const,
    },
  ],
};
const paint = createSolidAppearance({ fill: "#fff5da" });

export const EffectSample = ({
  node,
  geometry,
  effects,
  recipe,
}: {
  node: { type: string };
  geometry:
    | (Parameters<typeof buildAppearanceObjects>[1] & {
        bbox: typeof sample.bbox;
      })
    | null;
  effects: Effect[];
  recipe: EffectRecipe;
}) => {
  const prefix = useId();
  const useSample =
    !(geometry?.bbox?.height && geometry?.paths?.length) ||
    node.type === "vector" ||
    node.type === "group" ||
    geometry.paths.length > 80;
  const art = useSample ? sample : geometry;
  const box = art.bbox;
  const face = {
    type: "shape",
    id: prefix,
    appearance: paint,
    effects: useSample ? appendEffectRecipe([], recipe, 100) : effects,
  };
  const pad = box.height * 0.32;
  const viewBox = [
    box.minX - pad,
    box.minY - pad,
    box.width + 2 * pad,
    box.height + 2 * pad,
  ].join(" ");
  return (
    <svg
      aria-hidden="true"
      className="size-full h-16 rounded-md bg-[#202d3d]"
      viewBox={viewBox}
    >
      <CanvasEffectOwner
        effects={getLeafEffectPresentation(
          face as Parameters<typeof getLeafEffectPresentation>[0],
          art as Parameters<typeof getLeafEffectPresentation>[1]
        )}
        idPrefix={prefix}
      >
        <CanvasAppearanceObjects
          idPrefix={prefix}
          objects={buildAppearanceObjects(face, art, () => null)}
        />
      </CanvasEffectOwner>
    </svg>
  );
};
