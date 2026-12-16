interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
  planeTop: number;
  planeBottom: number;
}
interface Size {
  height: number;
  width: number;
}

export const getTaskBarPosition = (rect: Rect, host: Size, bar: Size) => {
  const top = 56,
    bottom = host.height - 78 - bar.height;
  const left = Math.min(278, host.width * 0.23),
    right = host.width - Math.min(264, host.width * 0.25) - bar.width;
  const gap = rect.planeBottom - rect.planeTop < 64 ? 36 : 14;
  const below = rect.y + rect.height + gap;
  const above = rect.y - gap - bar.height;
  const candidates = [
    Math.max(Math.min(rect.planeBottom + gap, bottom), below),
    Math.min(Math.max(rect.planeTop - gap - bar.height, top), above),
  ].filter(
    (y) =>
      y >= top &&
      y <= bottom &&
      (y >= rect.planeBottom - gap || y + bar.height <= rect.planeTop + gap)
  );
  const distance = (y: number) =>
    Math.min(Math.abs(y - below), Math.abs(y - above));
  const nearest = candidates.sort((a, b) => distance(a) - distance(b))[0];
  const y = nearest ?? (below <= bottom || above < top ? below : above);
  return {
    left:
      right < left
        ? (host.width - bar.width) / 2
        : clamp(rect.x + (rect.width - bar.width) / 2, left, right),
    top: clamp(y, top, bottom),
  };
};
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
