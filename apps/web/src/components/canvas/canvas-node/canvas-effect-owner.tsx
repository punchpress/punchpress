import type { EffectPresentation } from "@punchpress/engine";
import { memo, type ReactNode } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { renderSvgElement } from "./svg-element";

export const CanvasEffectOwner = memo(function CanvasEffectOwner({
  children,
  effects,
  idPrefix,
}: {
  children: ReactNode;
  effects: EffectPresentation | null;
  idPrefix: string;
}) {
  const editor = useEditor();

  if (!effects) {
    return children;
  }

  const id = `${idPrefix}fx`;

  return (
    <>
      <defs>
        {renderSvgElement(editor.appearance.effects.buildFilter(effects, id))}
      </defs>
      <g filter={`url(#${id})`}>{children}</g>
    </>
  );
});
