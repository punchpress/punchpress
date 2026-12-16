import type { Editor, Effect, EffectRecipe } from "@punchpress/engine";
import type { NodeDocument } from "@punchpress/punch-schema";
import { useId } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { CanvasAppearanceObjects } from "../../../canvas/canvas-node/canvas-appearance-objects";
import { CanvasEffectOwner } from "../../../canvas/canvas-node/canvas-effect-owner";
const sampleFill = (node: NodeDocument | { type: string }) => {
  if (!("appearance" in node)) return;
  const paint = node.appearance.fills.find(
    (fill) => fill.enabled && fill.opacity > 0
  )?.paint;
  return paint?.kind === "solid" ? paint.color : undefined;
};
type EffectSampleGeometry = Parameters<
  Editor["appearance"]["effects"]["getSamplePresentation"]
>[0]["geometry"];

export const EffectSample = ({
  node,
  geometry,
  effects,
  recipe,
}: {
  node: NodeDocument | { type: string };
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
    fill: sampleFill(node),
    node,
    recipe,
  });

  return (
    <svg
      aria-hidden="true"
      className="size-full h-16 rounded-(--field-radius)"
      viewBox={sample.viewBox}
    >
      <CanvasEffectOwner effects={sample.effects} idPrefix={prefix}>
        <CanvasAppearanceObjects idPrefix={prefix} objects={sample.objects} />
      </CanvasEffectOwner>
    </svg>
  );
};
