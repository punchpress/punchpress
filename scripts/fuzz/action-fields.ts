import type { ShapeKindDocument } from "../../packages/punch-schema/src/index";
import { FuzzError } from "./errors";
import type { FuzzAction } from "./types";

export const actionPoint = (action: FuzzAction) => {
  const value = action.point;
  if (!value || typeof value !== "object") {
    throw harnessError("Expected a path point reference.");
  }
  const pointRef = value as Record<string, unknown>;
  return {
    contourIndex: integer(pointRef, "contourIndex"),
    segmentIndex: integer(pointRef, "segmentIndex"),
  };
};

export const point = (action: FuzzAction, key: string) => {
  const value = action[key];
  if (!value || typeof value !== "object") {
    throw harnessError(`Expected point: ${key}`);
  }
  const candidate = value as Record<string, unknown>;
  return { x: number(candidate, "x"), y: number(candidate, "y") };
};

export const shape = (action: FuzzAction, key: string): ShapeKindDocument => {
  const value = text(action, key);
  if (value !== "ellipse" && value !== "polygon" && value !== "star") {
    throw harnessError(`Invalid shape: ${value}`);
  }
  return value;
};

export const text = (action: FuzzAction, key: string) => {
  if (typeof action[key] !== "string") {
    throw harnessError(`Expected text field: ${key}`);
  }
  return action[key] as string;
};

export const bool = (action: FuzzAction, key: string) => {
  if (typeof action[key] !== "boolean") {
    throw harnessError(`Expected boolean field: ${key}`);
  }
  return action[key] as boolean;
};

export const optionalBool = (action: FuzzAction, key: string) => {
  if (action[key] === undefined) {
    return false;
  }
  return bool(action, key);
};

export const integer = (value: Record<string, unknown>, key: string) => {
  if (typeof value[key] !== "number" || !Number.isInteger(value[key])) {
    throw harnessError(`Expected integer field: ${key}`);
  }
  return value[key] as number;
};

export const number = (value: Record<string, unknown>, key: string) => {
  if (typeof value[key] !== "number" || !Number.isFinite(value[key])) {
    throw harnessError(`Expected finite number field: ${key}`);
  }
  return value[key] as number;
};

export const harnessError = (message: string) =>
  new FuzzError("harness-error", "action", message);
