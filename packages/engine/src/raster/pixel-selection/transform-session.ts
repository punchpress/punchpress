import type { RasterPoint } from "../contracts";
import type { SelectionMask } from "./mask";
import type { AffineMatrix } from "./plane";

export type TransformBox = {
  readonly center: RasterPoint;
  readonly height: number;
  readonly rotation: number;
  readonly width: number;
};

export type SelectionTransformSession = {
  readonly box: TransformBox;
  readonly origin: TransformBox;
  readonly planeId: string;
  readonly source: SelectionMask;
};

const SCALE_HANDLES = {
  e: { x: 1, y: 0 },
  n: { x: 0, y: -1 },
  ne: { x: 1, y: -1 },
  nw: { x: -1, y: -1 },
  s: { x: 0, y: 1 },
  se: { x: 1, y: 1 },
  sw: { x: -1, y: 1 },
  w: { x: -1, y: 0 },
} as const;

export type TransformScaleHandle = keyof typeof SCALE_HANDLES;

export type TransformGrip = TransformScaleHandle | "move" | "rotate";

export type TransformDragModifiers = {
  fromCenter?: boolean;
  constrain?: boolean;
};

const MIN_EXTENT = 1;
const ROTATION_SNAP = Math.PI / 12;

export const createTransformSession = (
  planeId: string,
  source: SelectionMask
): SelectionTransformSession => {
  const { height, width, x, y } = source.rect;
  const origin = {
    center: { x: x + width / 2, y: y + height / 2 },
    height,
    rotation: 0,
    width,
  };

  return { box: origin, origin, planeId, source };
};

export const getTransformMatrix = ({
  box,
  origin,
}: SelectionTransformSession): AffineMatrix => {
  const scaleX = box.width / origin.width;
  const scaleY = box.height / origin.height;
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  const a = cos * scaleX;
  const b = sin * scaleX;
  const c = -sin * scaleY;
  const d = cos * scaleY;

  return {
    a,
    b,
    c,
    d,
    e: box.center.x - (a * origin.center.x + c * origin.center.y),
    f: box.center.y - (b * origin.center.x + d * origin.center.y),
  };
};

export const getTransformHandles = (box: TransformBox) =>
  (Object.keys(SCALE_HANDLES) as TransformScaleHandle[]).map((handle) => ({
    handle,
    point: toPlane(box, {
      x: (SCALE_HANDLES[handle].x * box.width) / 2,
      y: (SCALE_HANDLES[handle].y * box.height) / 2,
    }),
  }));

export const hitTestTransform = (
  box: TransformBox,
  point: RasterPoint,
  tolerance: number
): TransformGrip => {
  for (const { handle, point: handlePoint } of getTransformHandles(box)) {
    if (
      Math.hypot(point.x - handlePoint.x, point.y - handlePoint.y) <= tolerance
    ) {
      return handle;
    }
  }

  const local = toLocal(box, point);

  return Math.abs(local.x) <= Math.abs(box.width) / 2 &&
    Math.abs(local.y) <= Math.abs(box.height) / 2
    ? "move"
    : "rotate";
};

export const dragTransform = (
  box: TransformBox,
  grip: TransformGrip,
  start: RasterPoint,
  point: RasterPoint,
  modifiers: TransformDragModifiers = {}
): TransformBox => {
  if (grip === "move") {
    return {
      ...box,
      center: {
        x: box.center.x + point.x - start.x,
        y: box.center.y + point.y - start.y,
      },
    };
  }

  if (grip === "rotate") {
    const turn =
      Math.atan2(point.y - box.center.y, point.x - box.center.x) -
      Math.atan2(start.y - box.center.y, start.x - box.center.x);
    const rotation = box.rotation + turn;

    return {
      ...box,
      rotation: modifiers.constrain
        ? Math.round(rotation / ROTATION_SNAP) * ROTATION_SNAP
        : rotation,
    };
  }

  return scaleBox(box, SCALE_HANDLES[grip], start, point, modifiers);
};

const scaleBox = (
  box: TransformBox,
  side: { x: number; y: number },
  start: RasterPoint,
  point: RasterPoint,
  { constrain = false, fromCenter = false }: TransformDragModifiers
): TransformBox => {
  const delta = toLocalVector(box, {
    x: point.x - start.x,
    y: point.y - start.y,
  });
  const reach = fromCenter ? 2 : 1;
  let width = box.width + side.x * delta.x * reach;
  let height = box.height + side.y * delta.y * reach;

  if (constrain) {
    const scaleX = side.x ? width / box.width : 0;
    const scaleY = side.y ? height / box.height : 0;
    const scale = Math.abs(scaleX) >= Math.abs(scaleY) ? scaleX : scaleY;

    width = box.width * scale;
    height = box.height * scale;
  }

  width = atLeast(width);
  height = atLeast(height);

  const shift = fromCenter
    ? { x: 0, y: 0 }
    : {
        x: side.x ? (side.x * (width - box.width)) / 2 : 0,
        y: side.y ? (side.y * (height - box.height)) / 2 : 0,
      };
  const offset = toPlaneVector(box, shift);

  return {
    ...box,
    center: { x: box.center.x + offset.x, y: box.center.y + offset.y },
    height,
    width,
  };
};

const atLeast = (extent: number) =>
  Math.abs(extent) < MIN_EXTENT ? (extent < 0 ? -1 : 1) * MIN_EXTENT : extent;

const toLocalVector = (box: TransformBox, vector: RasterPoint) => {
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);

  return {
    x: cos * vector.x + sin * vector.y,
    y: -sin * vector.x + cos * vector.y,
  };
};

const toPlaneVector = (box: TransformBox, vector: RasterPoint) => {
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);

  return {
    x: cos * vector.x - sin * vector.y,
    y: sin * vector.x + cos * vector.y,
  };
};

const toLocal = (box: TransformBox, point: RasterPoint) =>
  toLocalVector(box, {
    x: point.x - box.center.x,
    y: point.y - box.center.y,
  });

const toPlane = (box: TransformBox, local: RasterPoint) => {
  const vector = toPlaneVector(box, local);

  return { x: box.center.x + vector.x, y: box.center.y + vector.y };
};
