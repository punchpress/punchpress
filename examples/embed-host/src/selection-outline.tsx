import { useSelectionScreenBounds } from "@punchpress/react";

// Host UI in front of the canvas, positioned from the selection's screen rect.
export const SelectionOutline = () => {
  const bounds = useSelectionScreenBounds();

  if (!bounds) {
    return null;
  }

  return (
    <div
      className="host-selection-outline"
      data-testid="host-selection-outline"
      style={{
        height: bounds.height,
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
      }}
    />
  );
};
