import {
  type AppearanceObject,
  buildAppearanceElements,
} from "@punchpress/engine";
import { memo } from "react";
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
  const elements = buildAppearanceElements(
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
