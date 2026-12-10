const FAR = 1e20;

/**
 * Exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher)
 * over a width x height grid. `seeds(index)` marks the pixels distances are
 * measured to; the result holds each pixel's squared distance to the
 * nearest seed, or a huge value when there is none.
 */
export const squaredDistanceTransform = (
  width: number,
  height: number,
  seeds: (index: number) => boolean
) => {
  // Vertical distance to the nearest seed: two row-at-a-time sweeps.
  const grid = new Float64Array(width * height);

  for (let x = 0; x < width; x += 1) {
    grid[x] = seeds(x) ? 0 : FAR;
  }

  for (let y = 1; y < height; y += 1) {
    const offset = y * width;

    for (let x = 0; x < width; x += 1) {
      grid[offset + x] = seeds(offset + x) ? 0 : grid[offset - width + x] + 1;
    }
  }

  for (let y = height - 2; y >= 0; y -= 1) {
    const offset = y * width;

    for (let x = 0; x < width; x += 1) {
      const below = grid[offset + width + x] + 1;

      if (below < grid[offset + x]) {
        grid[offset + x] = below;
      }
    }
  }

  // Horizontal pass: lower envelope over the squared vertical distances.
  const line = new Float64Array(width);
  const output = new Float64Array(width);
  const hull = new Int32Array(width);
  const breaks = new Float64Array(width + 1);

  for (let y = 0; y < height; y += 1) {
    const offset = y * width;

    for (let x = 0; x < width; x += 1) {
      const value = grid[offset + x];

      line[x] = value >= FAR ? FAR : value * value;
    }
    transformLine(line, width, output, hull, breaks);
    grid.set(output, offset);
  }

  return grid;
};

// Lower envelope of parabolas rooted at each sample.
const transformLine = (
  f: Float64Array,
  n: number,
  d: Float64Array,
  v: Int32Array,
  z: Float64Array
) => {
  let k = 0;

  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;

  for (let q = 1; q < n; q += 1) {
    let s =
      (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);

    while (s <= z[k]) {
      k -= 1;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }

    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }

  k = 0;
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) {
      k += 1;
    }
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
};
