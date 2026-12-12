export type WindowLab = (index: number, out: Float32Array) => Float32Array;

const MAX_CENTERS = 4;
const MAX_MODEL_SAMPLES = 1024;

export const labDistance = (a: Float32Array, b: Float32Array) => {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  const dt = a[3] - b[3];

  return Math.sqrt(dl * dl + da * da + db * db + dt * dt);
};

export const nearestCenter = (color: Float32Array, centers: Float32Array) => {
  let best = Number.POSITIVE_INFINITY;

  for (let center = 0; center < centers.length; center += 4) {
    const dl = color[0] - centers[center];
    const da = color[1] - centers[center + 1];
    const db = color[2] - centers[center + 2];
    const dt = color[3] - centers[center + 3];

    best = Math.min(best, dl * dl + da * da + db * db + dt * dt);
  }

  return Math.sqrt(best);
};

export const fitCenters = (lab: WindowLab, seeds: readonly number[]) => {
  const stride = Math.max(1, Math.floor(seeds.length / MAX_MODEL_SAMPLES));
  const samples = seeds.filter((_, index) => index % stride === 0);
  const count = Math.min(MAX_CENTERS, samples.length);
  const colors = samples.map((sample) => lab(sample, new Float32Array(4)));
  const centers = new Float32Array(count * 4);

  for (let center = 0; center < count; center += 1) {
    centers.set(
      colors[Math.floor((center * colors.length) / count)],
      center * 4
    );
  }

  for (let iteration = 0; iteration < 6; iteration += 1) {
    const sums = new Float64Array(count * 5);

    for (const color of colors) {
      const center = closestCenterIndex(color, centers);

      for (let channel = 0; channel < 4; channel += 1) {
        sums[center * 5 + channel] += color[channel];
      }

      sums[center * 5 + 4] += 1;
    }

    for (let center = 0; center < count; center += 1) {
      const members = sums[center * 5 + 4];
      if (members <= 0) {
        continue;
      }

      for (let channel = 0; channel < 4; channel += 1) {
        centers[center * 4 + channel] = sums[center * 5 + channel] / members;
      }
    }
  }

  return centers;
};

const closestCenterIndex = (color: Float32Array, centers: Float32Array) => {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let center = 0; center < centers.length / 4; center += 1) {
    let distance = 0;

    for (let channel = 0; channel < 4; channel += 1) {
      distance += (color[channel] - centers[center * 4 + channel]) ** 2;
    }

    if (distance < bestDistance) {
      best = center;
      bestDistance = distance;
    }
  }

  return best;
};

export const getModelReach = (
  lab: WindowLab,
  seeds: readonly number[],
  centers: Float32Array
) => {
  const color = new Float32Array(4);
  const distances = seeds
    .map((seed) => nearestCenter(lab(seed, color), centers))
    .sort((a, b) => a - b);
  const spread = distances[Math.floor(distances.length * 0.9)] ?? 0;

  return Math.min(40, Math.max(10, spread * 1.5 + 8));
};
