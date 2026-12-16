import type { Appearance, AppearanceObject } from "./appearance-types";
import { getNodeEffects } from "./effects/effect-model";

export type ExtrudeEffect = NonNullable<AppearanceObject["extrusions"]>[number];

export interface CachedStyleSnapshot {
  appearance: Appearance;
  extrusions: readonly ExtrudeEffect[];
  opacity: number;
}

export const getActiveExtrusions = (styleNode: unknown): ExtrudeEffect[] => {
  const extrusions: ExtrudeEffect[] = [];

  for (const effect of getNodeEffects(styleNode)) {
    if (effect.kind === "extrude" && effect.enabled && effect.opacity > 0) {
      extrusions.push(effect);
    }
  }

  return extrusions;
};

const haveSameExtrusions = (
  a: readonly ExtrudeEffect[],
  b: readonly ExtrudeEffect[]
) => {
  if (a.length !== b.length) {
    return false;
  }

  for (let index = 0; index < a.length; index += 1) {
    const left = a[index];
    const right = b[index];

    if (
      left !== right &&
      (left.id !== right.id ||
        left.x !== right.x ||
        left.y !== right.y ||
        left.color !== right.color ||
        left.opacity !== right.opacity)
    ) {
      return false;
    }
  }

  return true;
};

export const haveSamePaintBox = (
  a: AppearanceObject["paintBox"],
  b: AppearanceObject["paintBox"]
) => {
  if (a === b) {
    return true;
  }

  if (!(a && b)) {
    return false;
  }

  return (
    a.minX === b.minX &&
    a.minY === b.minY &&
    a.maxX === b.maxX &&
    a.maxY === b.maxY
  );
};

export const haveSameStyleSnapshots = (
  a: readonly (CachedStyleSnapshot | null)[],
  b: readonly (CachedStyleSnapshot | null)[]
) => {
  if (a.length !== b.length) {
    return false;
  }

  for (let index = 0; index < a.length; index += 1) {
    const left = a[index];
    const right = b[index];

    if (left === right) {
      continue;
    }

    if (!(left && right)) {
      return false;
    }

    if (
      left.appearance !== right.appearance ||
      left.opacity !== right.opacity ||
      !haveSameExtrusions(left.extrusions, right.extrusions)
    ) {
      return false;
    }
  }

  return true;
};
