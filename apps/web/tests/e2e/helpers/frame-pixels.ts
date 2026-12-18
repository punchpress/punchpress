import type { decodePng } from "./png";

interface Size {
  width: number;
  height: number;
}

export interface ScreenFrame {
  image: ReturnType<typeof decodePng>;
  viewport: Size;
}

export const changedPixelRatio = (
  previous: ScreenFrame,
  current: ScreenFrame,
  region: Size & { x: number; y: number },
  { step = 1, threshold = 0 } = {}
) => {
  const { image, viewport } = current;
  if (
    image.width !== previous.image.width ||
    image.height !== previous.image.height ||
    viewport.width !== previous.viewport.width ||
    viewport.height !== previous.viewport.height
  ) {
    throw new Error("Cannot compare frames of different sizes");
  }

  const { x, y, width, height } = region;
  const insideViewport =
    x >= 0 &&
    y >= 0 &&
    width > 0 &&
    height > 0 &&
    x + width <= viewport.width &&
    y + height <= viewport.height;
  if (!insideViewport) {
    throw new Error("Expected a nonempty region within the viewport");
  }
  if (
    !Number.isInteger(step) ||
    step < 1 ||
    !(threshold >= 0 && threshold < 765)
  ) {
    throw new Error(
      "Expected a positive integer step and a detectable RGB difference"
    );
  }
  const scaleX = image.width / viewport.width;
  const scaleY = image.height / viewport.height;
  const minX = Math.floor(x * scaleX);
  const minY = Math.floor(y * scaleY);
  const maxX = Math.ceil((x + width) * scaleX);
  const maxY = Math.ceil((y + height) * scaleY);
  const before = previous.image.data;
  const after = image.data;
  let changed = 0;
  let sampled = 0;
  for (let row = minY; row < maxY; row += step) {
    for (let col = minX; col < maxX; col += step) {
      const index = (row * image.width + col) * 4;
      const delta =
        Math.abs(after[index] - before[index]) +
        Math.abs(after[index + 1] - before[index + 1]) +
        Math.abs(after[index + 2] - before[index + 2]);
      if (delta > threshold) changed++;
      sampled++;
    }
  }
  return changed / sampled;
};
