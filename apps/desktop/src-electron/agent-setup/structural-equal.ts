import { isPlainObject } from "./config-format.js";

export const structurallyEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) {
    return true;
  }

  if (a instanceof Date || b instanceof Date) {
    return (
      a instanceof Date && b instanceof Date && dateText(a) === dateText(b)
    );
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => structurallyEqual(item, b[index]))
    );
  }

  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);

    return (
      keys.length === Object.keys(b).length &&
      keys.every(
        (key) => Object.hasOwn(b, key) && structurallyEqual(a[key], b[key])
      )
    );
  }

  return false;
};

const dateText = (date: Date) => {
  return Number.isNaN(date.getTime()) ? String(date) : date.toISOString();
};
