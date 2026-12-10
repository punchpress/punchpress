import type { Editor } from "@punchpress/engine";

// How close to a row's bottom edge an Alt-click counts as the boundary with
// the row below.
const BOUNDARY_PX = 5;

// Photoshop's Alt-click between two layers: clips the upper layer to the one
// below it, or releases it.
export const toggleClippingAtRowBoundary = (
  editor: Editor,
  nodeId: string,
  event: React.MouseEvent<HTMLElement>
) => {
  // Alt-click on a thumbnail views its mask instead.
  if (
    !event.altKey ||
    (event.target as Element).closest("[data-layer-thumbnail]")
  ) {
    return false;
  }

  const rect = event.currentTarget.getBoundingClientRect();

  return (
    rect.bottom - event.clientY <= BOUNDARY_PX &&
    editor.toggleClipping([nodeId])
  );
};
