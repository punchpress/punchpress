import { areRecordsEqual as isEqual } from "@punchpress/store";
import { type ObjectDiff, ValueOpType } from "./diff-types";

export const applyObjectDiff = <T extends object>(
  object: T,
  objectDiff: ObjectDiff
): T => {
  if (!object || typeof object !== "object") {
    return object;
  }

  const isArray = Array.isArray(object);
  let newObject: Record<string | number, unknown> | unknown[] | undefined;
  const ensureClone = () => {
    newObject ??= isArray
      ? [...(object as unknown[])]
      : { ...(object as Record<string, unknown>) };
    return newObject;
  };
  const set = (key: string, value: unknown) => {
    const target = ensureClone();
    if (Array.isArray(target)) {
      target[Number(key)] = value;
    } else {
      target[key] = value;
    }
  };

  for (const [key, op] of Object.entries(objectDiff)) {
    if (key === "__proto__") {
      continue;
    }

    const current = (object as Record<string, unknown>)[key];

    switch (op[0]) {
      case ValueOpType.Put: {
        if (!isEqual(current, op[1])) {
          set(key, op[1]);
        }
        break;
      }
      case ValueOpType.Append: {
        const [, value, offset] = op;

        if (
          Array.isArray(current) &&
          Array.isArray(value) &&
          current.length === offset
        ) {
          set(key, [...current, ...value]);
        } else if (
          typeof current === "string" &&
          typeof value === "string" &&
          current.length === offset
        ) {
          set(key, current + value);
        }
        break;
      }
      case ValueOpType.Patch: {
        if (current && typeof current === "object") {
          const patched = applyObjectDiff(current, op[1]);

          if (patched !== current) {
            set(key, patched);
          }
        }
        break;
      }
      case ValueOpType.Delete: {
        if (Object.hasOwn(object, key)) {
          Reflect.deleteProperty(ensureClone(), key);
        }
        break;
      }
      default:
        break;
    }
  }

  return (newObject as T | undefined) ?? object;
};
