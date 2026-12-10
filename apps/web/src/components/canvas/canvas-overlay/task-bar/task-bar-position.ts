interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}
interface Size {
  height: number;
  width: number;
}

const GAP = 8;
const MARGIN = 8;

/**
 * Photoshop's contextual task bar: centered under the selection, flipped
 * above it when there is no room below, and always inside the canvas host.
 */
export const getTaskBarPosition = (rect: Rect, host: Size, bar: Size) => {
  const below = rect.y + rect.height + GAP;
  const above = rect.y - GAP - bar.height;
  const fitsBelow = below + bar.height + MARGIN <= host.height;

  return {
    left: clamp(
      rect.x + rect.width / 2 - bar.width / 2,
      MARGIN,
      host.width - MARGIN - bar.width
    ),
    top: clamp(
      fitsBelow || above < MARGIN ? below : above,
      MARGIN,
      host.height - MARGIN - bar.height
    ),
  };
};

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
