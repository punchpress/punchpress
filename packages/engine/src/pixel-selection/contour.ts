import type { RasterPoint } from "../raster/contracts";
import type { SelectionMask } from "./mask";

const THRESHOLD = 128;

/**
 * Traces the 50% coverage boundary along pixel edges (marching squares on
 * the pixel-corner grid) into closed polylines in plane px. Each loop keeps
 * selected pixels on its right in y-down space; diagonal-only neighbors stay
 * separate loops. Cost is one pass over the mask rect plus the perimeter.
 */
export const traceMaskContours = (
  mask: SelectionMask | null
): RasterPoint[][] => {
  if (!mask) {
    return [];
  }

  const { data, rect } = mask;
  const { width, height } = rect;
  const gridWidth = width + 1;
  const edges = new EdgeList();
  let previous = new Uint8Array(width + 2);
  let current = new Uint8Array(width + 2);

  for (let y = 0; y <= height; y += 1) {
    current.fill(0);

    if (y < height) {
      const offset = y * width;

      for (let x = 0; x < width; x += 1) {
        current[x + 1] = data[offset + x] >= THRESHOLD ? 1 : 0;
      }
    }

    for (let x = 0; x <= width; x += 1) {
      const inside = current[x + 1];
      const above = previous[x + 1];
      const left = current[x];

      if (inside !== above && x < width) {
        const a = y * gridWidth + x;

        if (inside) {
          edges.add(a, a + 1);
        } else {
          edges.add(a + 1, a);
        }
      }

      if (inside !== left && y < height) {
        const a = y * gridWidth + x;

        if (inside) {
          edges.add(a + gridWidth, a);
        } else {
          edges.add(a, a + gridWidth);
        }
      }
    }

    [previous, current] = [current, previous];
  }

  return edges.traceLoops(gridWidth).map((loop) =>
    loop.map((vertex) => ({
      x: rect.x + (vertex % gridWidth),
      y: rect.y + Math.floor(vertex / gridWidth),
    }))
  );
};

export const contoursToSvgPath = (contours: readonly RasterPoint[][]) =>
  contours
    .map(
      (loop) =>
        `M${loop.map((point) => `${round(point.x)} ${round(point.y)}`).join("L")}Z`
    )
    .join("");

const round = (value: number) => Math.round(value * 100) / 100;

class EdgeList {
  from: number[] = [];
  to: number[] = [];
  outgoing = new Map<number, number[]>();

  add(from: number, to: number) {
    const index = this.from.length;
    const list = this.outgoing.get(from);

    this.from.push(from);
    this.to.push(to);

    if (list) {
      list.push(index);
    } else {
      this.outgoing.set(from, [index]);
    }
  }

  traceLoops(gridWidth: number) {
    const used = new Uint8Array(this.from.length);
    const loops: number[][] = [];

    for (let start = 0; start < this.from.length; start += 1) {
      if (used[start]) {
        continue;
      }

      const loop: number[] = [];
      let edge = start;

      while (!used[edge]) {
        used[edge] = 1;
        loop.push(this.from[edge]);
        edge = this.nextEdge(edge, used, gridWidth);
      }

      loops.push(dropCollinear(loop, gridWidth));
    }

    return loops;
  }

  // At a vertex shared by diagonal pixels, turn right so they stay apart.
  nextEdge(edge: number, used: Uint8Array, gridWidth: number) {
    const candidates = this.outgoing.get(this.to[edge]) || [];
    const open = candidates.filter((candidate) => !used[candidate]);

    if (open.length < 2) {
      return open[0] ?? edge;
    }

    const [dx, dy] = getDirection(this.from[edge], this.to[edge], gridWidth);

    return (
      open.find((candidate) => {
        const [cx, cy] = getDirection(
          this.from[candidate],
          this.to[candidate],
          gridWidth
        );

        return cx === -dy && cy === dx;
      }) ?? open[0]
    );
  }
}

const getDirection = (from: number, to: number, _gridWidth: number) => {
  const delta = to - from;

  if (delta === 1 || delta === -1) {
    return [delta, 0];
  }

  return [0, Math.sign(delta)];
};

const dropCollinear = (loop: number[], gridWidth: number) => {
  const kept: number[] = [];

  for (let index = 0; index < loop.length; index += 1) {
    const previous = loop[(index - 1 + loop.length) % loop.length];
    const vertex = loop[index];
    const next = loop[(index + 1) % loop.length];
    const [ax, ay] = getDirection(previous, vertex, gridWidth);
    const [bx, by] = getDirection(vertex, next, gridWidth);

    if (ax !== bx || ay !== by) {
      kept.push(vertex);
    }
  }

  return kept;
};
