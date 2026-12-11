import { appendEffectRecipe, EFFECT_RECIPES } from "@punchpress/engine";
import { effectRecipeLabels } from "@/components/panels/properties/effects/effect-picker";
import { EffectSample } from "@/components/panels/properties/effects/effect-sample";
export const Example = () => {
  return (
    <div className="grid w-full max-w-sm grid-cols-3 gap-2">
      {EFFECT_RECIPES.map((recipe) => (
        <div className="grid w-full gap-1 text-center" key={recipe}>
          <EffectSample
            effects={appendEffectRecipe([], recipe, 100)}
            geometry={null}
            node={{ type: "group" }}
            recipe={recipe}
          />
          {effectRecipeLabels[recipe]}
        </div>
      ))}
    </div>
  );
};
