import type { Editor } from "@punchpress/engine";

const BOUNDARY_PX = 5;

export const toggleClippingAtRowBoundary = (
  editor: Editor,
  nodeId: string,
  event: React.MouseEvent<HTMLElement>
) => {
  if (
    !event.altKey ||
    (event.target as Element).closest(
      "[data-layer-thumbnail], [data-layer-alt-action]"
    )
  ) {
    return false;
  }

  const rect = event.currentTarget.getBoundingClientRect();

  return (
    rect.bottom - event.clientY <= BOUNDARY_PX &&
    editor.appearance.masks.toggleClipping([nodeId])
  );
};
