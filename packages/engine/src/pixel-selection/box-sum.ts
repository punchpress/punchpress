/** Which ends of an axis repeat their edge value instead of reading 0. */
export type BoxSumEdges = { end: boolean; start: boolean };

/**
 * Sums a (2·box+1) window along one axis of a width x height grid. Past an
 * edge the window reads 0, or repeats the edge value where `edges` says so.
 */
export const boxSumAxis = (
  source: Float32Array,
  width: number,
  height: number,
  box: number,
  horizontal: boolean,
  edges: BoxSumEdges = { end: false, start: false }
) =>
  horizontal
    ? sumRows(source, width, height, box, edges)
    : sumColumns(source, width, height, box, edges);

const sumRows = (
  source: Float32Array,
  width: number,
  height: number,
  box: number,
  edges: BoxSumEdges
) => {
  const target = new Float32Array(source.length);
  const padded = new Float32Array(width + box * 2 + 1);

  for (let y = 0; y < height; y += 1) {
    const offset = y * width;

    padded.fill(edges.start ? source[offset] : 0, 0, box);
    padded.set(source.subarray(offset, offset + width), box);
    padded.fill(edges.end ? source[offset + width - 1] : 0, box + width);

    let sum = 0;

    for (let index = 0; index <= box * 2; index += 1) {
      sum += padded[index];
    }

    target[offset] = sum;
    for (let x = 1; x < width; x += 1) {
      sum += padded[x + box * 2] - padded[x - 1];
      target[offset + x] = sum;
    }
  }

  return target;
};

// Row-at-a-time running column sums keep memory access sequential.
const sumColumns = (
  source: Float32Array,
  width: number,
  height: number,
  box: number,
  edges: BoxSumEdges
) => {
  const target = new Float32Array(source.length);
  const sums = new Float32Array(width);
  const last = height - 1;
  const zero = new Float32Array(width);
  const row = (y: number) => {
    if (y < 0) {
      return edges.start ? source.subarray(0, width) : zero;
    }

    if (y > last) {
      return edges.end ? source.subarray(last * width, height * width) : zero;
    }

    return source.subarray(y * width, (y + 1) * width);
  };

  for (let y = -box; y <= box; y += 1) {
    const values = row(y);

    for (let x = 0; x < width; x += 1) {
      sums[x] += values[x];
    }
  }

  for (let y = 0; y < height; y += 1) {
    target.set(sums, y * width);

    const entering = row(y + box + 1);
    const leaving = row(y - box);

    for (let x = 0; x < width; x += 1) {
      sums[x] += entering[x] - leaving[x];
    }
  }

  return target;
};
