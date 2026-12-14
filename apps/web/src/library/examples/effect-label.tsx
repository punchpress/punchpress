import { EffectLabel } from "@/components/panels/properties/effects/effect-label";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const id = useEditor().appearance.effects.getSelection().effects[0].id;
  return (
    <div className="w-60 rounded-lg border bg-card p-3">
      <EffectLabel effectId={id} />
    </div>
  );
};
