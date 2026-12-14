import type { AppearanceObject } from "@punchpress/engine";
import { memo } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { renderSvgElement } from "./svg-element";

export const CanvasAppearanceObjects = memo(function CanvasAppearanceObjects({
  idPrefix,
  isEditing,
  objects,
}: {
  idPrefix: string;
  isEditing?: boolean;
  objects: readonly AppearanceObject[];
}) {
  const editor = useEditor();
  const elements = editor.appearance.buildElements(
    objects,
    createIdAllocator(idPrefix),
    { hidden: isEditing }
  );

  return elements.map(renderSvgElement);
});

const createIdAllocator = (prefix: string) => {
  const ids = new Map<string, string>();

  return (key: string) => {
    let id = ids.get(key);

    if (!id) {
      id = `${prefix}${ids.size}`;
      ids.set(key, id);
    }

    return id;
  };
};
