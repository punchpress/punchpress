import { DepthPad } from "@/components/panels/properties/effects/depth-pad";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const id = useEditor().appearance.effects.getSelection().effects[0].id;
  return (
    <div className="w-60 rounded-lg border bg-card p-3">
      <DepthPad effectId={id} />
    </div>
  );
};
