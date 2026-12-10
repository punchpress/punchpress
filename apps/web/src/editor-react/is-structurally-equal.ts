// Deep equality for plain data (arrays, plain objects, primitives); anything
// else compares by identity. `useValue`'s default, as in tldraw.
export const isStructurallyEqual = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) {
    return true;
  }

  if (Array.isArray(left)) {
    return (
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => isStructurallyEqual(item, right[index]))
    );
  }

  if (!(isPlainObject(left) && isPlainObject(right))) {
    return false;
  }

  const leftKeys = Object.keys(left);

  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every(
      (key) =>
        Object.hasOwn(right, key) && isStructurallyEqual(left[key], right[key])
    )
  );
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
};
