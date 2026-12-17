import type { BoundsEdges } from "../../nodes";
import type { TraceInk } from "./contour";

const controlBox = (ink: TraceInk) => {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const loop of ink.loops) {
    for (const command of loop) {
      for (let i = 0; i < command.length; i += 2) {
        minX = Math.min(minX, command[i]);
        minY = Math.min(minY, command[i + 1]);
        maxX = Math.max(maxX, command[i]);
        maxY = Math.max(maxY, command[i + 1]);
      }
    }
  }
  return { minX, minY, maxX, maxY };
};

const separate = (a: BoundsEdges, b: BoundsEdges) =>
  a.maxX < b.minX || a.maxY < b.minY || a.minX > b.maxX || a.minY > b.maxY;

interface Batch {
  boxes: BoundsEdges[];
  paint: TraceInk;
}

const findBatch = (ordered: Batch[], ink: TraceInk, box: BoundsEdges) => {
  if (ink.gradient) return null;
  let budget = 128;
  for (let i = ordered.length - 1; i >= 0; i--) {
    const { paint, boxes } = ordered[i];
    budget -= boxes.length;
    if (budget < 0 || !boxes.every((other) => separate(box, other))) break;
    if (
      !paint.gradient &&
      paint.color === ink.color &&
      (paint.opacity ?? 1) === (ink.opacity ?? 1)
    )
      return ordered[i];
  }
  return null;
};

export const collectInks = (inks: TraceInk[]) => {
  if (inks.length < 2) return inks;
  const ordered: Batch[] = [];
  for (const ink of inks) {
    const box = controlBox(ink);
    const batch = findBatch(ordered, ink, box);
    if (batch) {
      batch.boxes.push(box);
      for (const loop of ink.loops) batch.paint.loops.push(loop);
    } else {
      ordered.push({ boxes: [box], paint: { ...ink, loops: [...ink.loops] } });
    }
  }
  return ordered.map((batch) => batch.paint);
};
