import type { Editor, Effect, EffectRecipe } from "@punchpress/engine";
import { useId } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { CanvasAppearanceObjects } from "../../../canvas/canvas-node/canvas-appearance-objects";
import { CanvasEffectOwner } from "../../../canvas/canvas-node/canvas-effect-owner";

type EffectSampleGeometry = Parameters<
  Editor["appearance"]["effects"]["getSamplePresentation"]
>[0]["geometry"];

export const EffectSample = ({
  node,
  geometry,
  effects,
  recipe,
}: {
  node: { type: string };
  geometry: EffectSampleGeometry;
  effects: Effect[];
  recipe: EffectRecipe;
}) => {
  const editor = useEditor();
  const prefix = useId();
  const sample = editor.appearance.effects.getSamplePresentation({
    effects,
    geometry,
    idPrefix: prefix,
    node,
    recipe,
  });

  return (
    <svg
      aria-hidden="true"
      className="size-full h-16 rounded-md bg-[#202d3d]"
      viewBox={sample.viewBox}
    >
      <CanvasEffectOwner effects={sample.effects} idPrefix={prefix}>
        <CanvasAppearanceObjects idPrefix={prefix} objects={sample.objects} />
      </CanvasEffectOwner>
    </svg>
  );
};
