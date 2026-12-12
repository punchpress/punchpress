import { EffectsItem } from "./effects-item";
import { EffectsList } from "./effects-list";
import { EffectsRoot } from "./effects-root";
import { EffectsShadowFields } from "./effects-shadow-fields";

const Effects = {
  Item: EffectsItem,
  List: EffectsList,
  Root: EffectsRoot,
  ShadowFields: EffectsShadowFields,
};

export const EffectsPanel = () => {
  return (
    <Effects.Root>
      <Effects.List>
        {(effectId) => (
          <Effects.Item
            details={<Effects.ShadowFields effectId={effectId} />}
            effectId={effectId}
            key={effectId}
          />
        )}
      </Effects.List>
    </Effects.Root>
  );
};
