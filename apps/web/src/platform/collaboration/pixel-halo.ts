const palette = [
  [100, 134, 255],
  [164, 136, 255],
  [237, 137, 220],
  [255, 142, 120],
  [255, 188, 83],
  [101, 220, 179],
  [81, 200, 238],
];

const colors = Array.from({ length: palette.length * 100 }, (_, index) => {
  const stop = Math.floor(index / 100);
  const next = palette[(stop + 1) % palette.length];
  const rgb = palette[stop].map((value, i) =>
    Math.round(value + ((next[i] - value) * (index % 100)) / 100)
  );
  return `rgb(${rgb.join(",")})`;
});
const color = (phase: number) =>
  colors[
    ((Math.floor(phase * 100) % colors.length) + colors.length) % colors.length
  ];

const tile = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  alpha: number
) => {
  if (alpha < 0.025) return;
  ctx.fillStyle = fill;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillRect(
    Math.round((x - size / 2) * 2) / 2,
    Math.round((y - size / 2) * 2) / 2,
    size,
    size
  );
};

export const paintBadge = (ctx: CanvasRenderingContext2D, time: number) => {
  ctx.clearRect(0, 0, 36, 36);
  for (let i = 0; i < 9; i++) {
    const x = i % 3;
    const y = Math.floor(i / 3);
    const pulse = Math.sin(time * 3 - x * 1.7 - y * 1.36);
    tile(
      ctx,
      6 + x * 12,
      6 + y * 12,
      9.5 + pulse,
      color(i * 1.55 + time * 0.87),
      0.77 + pulse * 0.23
    );
  }
};

const pitch = 6;
const haloWidth = pitch * 4;

interface HaloView {
  width: number;
  height: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const createHaloStrip = (
  canvas: HTMLCanvasElement,
  edge: "top" | "bottom" | "left" | "right",
  view: HaloView
) => {
  const horizontal = edge === "top" || edge === "bottom";
  const reverse = edge === "bottom" || edge === "right";
  const edgeLength = horizontal ? view.width : view.height;
  const offset = reverse ? (horizontal ? view.height : view.width) : -haloWidth;
  const padding = horizontal ? haloWidth : 0;
  const near = horizontal ? view.left : view.top;
  const far = horizontal ? view.right : view.bottom;
  const start = Math.max(-padding, Math.floor(near / pitch) * pitch);
  const end = Math.min(edgeLength + padding, Math.ceil(far / pitch) * pitch);
  const length = end - start;
  const outside = horizontal
    ? view.top >= offset + haloWidth || view.bottom <= offset
    : view.left >= offset + haloWidth || view.right <= offset;
  if (length <= 0 || outside) {
    canvas.hidden = true;
    return null;
  }
  const width = horizontal ? length : haloWidth;
  const height = horizontal ? haloWidth : length;
  const density = Math.min(2, window.devicePixelRatio);
  canvas.hidden = false;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.style.left = `${horizontal ? start : offset}px`;
  canvas.style.top = `${horizontal ? offset : start}px`;
  const pixelWidth = Math.ceil(width * density);
  const pixelHeight = Math.ceil(height * density);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cells: {
    x: number;
    y: number;
    layer: number;
    pulse: number;
    hue: number;
    phase: number;
    wave: number;
    ripple: number;
    intensity: number;
  }[] = [];
  const edgeSeed = (horizontal ? 108 : 375) + (reverse ? 100 : 0);
  let seed = edgeSeed;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let along = start + pitch / 2; along < end; along += pitch) {
    seed = edgeSeed + Math.imul(Math.floor(along / pitch), 2654435761);
    const corner = Math.ceil(Math.max(-along, along - edgeLength) / pitch);
    for (let row = 1; row <= 4; row++) {
      const layer = Math.max(row, corner);
      const depth = (row - 0.5) * pitch;
      const across = reverse ? depth : haloWidth - depth;
      const x = horizontal ? along : across + offset;
      const y = horizontal ? across + offset : along;
      cells.push({
        x: horizontal ? along - start : across,
        y: horizontal ? across : along - start,
        layer,
        pulse: random() * Math.PI * 2,
        hue: (x + y) * 0.012 + random() * 2.7,
        phase: y * 0.026,
        wave: x * 0.051 + y * 0.036 + random() * 2.2,
        ripple: x * 0.024 - y * 0.048,
        intensity: 1.41 - layer * 0.39 + (random() - 0.5) * 0.78,
      });
    }
  }
  return (time: number) => {
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const cell of cells) {
      const wave =
        Math.sin(cell.wave - time * 1.62) +
        0.54 * Math.cos(cell.ripple + time * 1.28);
      const power = Math.min(1, Math.max(0, cell.intensity + wave * 0.31));
      const alpha =
        power * (0.66 + 0.27 * Math.sin(time * 2.1 + cell.pulse)) +
        (cell.layer === 1 ? 0.07 : 0);
      const fill = color(
        cell.hue + 0.86 * Math.sin(cell.phase + time * 0.62) - time * 0.53
      );
      tile(ctx, cell.x, cell.y, 2.7 + 2.3 * power, fill, alpha);
    }
  };
};
