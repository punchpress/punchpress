import type {
  ImageNodeDocument,
  PathNodeDocument,
  ShapeNodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import { createSolidAppearance } from "../../appearance";
import {
  buildNodeCapabilityGeometry,
  createDefaultShapeNode,
  createId,
  getImageNodeBounds,
  getLocalBoundsCenter,
  getNodeWorldTransform,
  getWorldPointFromTransformFrame,
  type Bounds,
  type Point,
} from "../../nodes";
import {
  ellipse,
  rectangle,
  traceContour,
  type TraceArtwork,
  type TraceInk,
} from "./contour";
import { collectInks } from "./inks";

const linearAppearance = (
  gradient: NonNullable<TraceInk["gradient"]>,
  box: Bounds
): PathNodeDocument["appearance"] | null => {
  if (
    gradient.kind !== "linear" ||
    gradient.stops.length < 2 ||
    gradient.stops.length > 8 ||
    !box.width ||
    !box.height
  )
    return null;
  const position = (x: number, y: number) => ({
    x: (x - box.minX) / box.width,
    y: (y - box.minY) / box.height,
  });
  return {
    strokes: [],
    fills: [
      {
        id: "fill-1",
        opacity: 1,
        enabled: true,
        paint: {
          kind: "linear-gradient",
          start: position(gradient.x1, gradient.y1),
          end: position(gradient.x2, gradient.y2),
          stops: gradient.stops.map((stop, i) => ({
            ...stop,
            color: stop.color.toLowerCase(),
            id: `stop-${i + 1}`,
            opacity: 1,
          })),
        },
      },
    ],
  };
};

const projection = (image: ImageNodeDocument, art: TraceArtwork) => {
  const source = getNodeWorldTransform(image, getImageNodeBounds(image));
  const frame = {
    ...source,
    localCenter: { x: art.width / 2, y: art.height / 2 },
    scaleX: (source.scaleX * image.width) / art.width,
    scaleY: (source.scaleY * image.height) / art.height,
  };
  return (center: Point, local = center) => {
    const world = getWorldPointFromTransformFrame(frame, center);
    return {
      rotation: frame.rotation,
      scaleX: frame.scaleX,
      scaleY: frame.scaleY,
      x: world.x - local.x,
      y: world.y - local.y,
    };
  };
};

const pathsForInk = (ink: TraceInk) => {
  const contours: VectorContourDocument[] = [];
  for (const loop of ink.loops) {
    if (!loop.every((command) => command.every(Number.isFinite))) return null;
    const contour = traceContour(loop);
    if (contour) contours.push(contour);
  }
  return contours;
};

export const editableArtwork = (
  image: ImageNodeDocument,
  art: TraceArtwork,
  parentId: string
) => {
  if (
    !(art.width > 0 && art.height > 0) ||
    !Number.isFinite(art.width + art.height)
  )
    return null;
  const project = projection(image, art);
  const children: (PathNodeDocument | ShapeNodeDocument)[] = [];
  const palette = new Map<string, number>();
  for (const ink of collectInks(art.layers)) {
    const contours = pathsForInk(ink);
    const appearance = createSolidAppearance({ fill: ink.color });
    if (!contours || !appearance.fills.length) return null;
    if (!contours.length) continue;
    if (!palette.has(ink.color)) palette.set(ink.color, palette.size + 1);
    const name = ink.gradient ? "Gradient" : `Ink ${palette.get(ink.color)}`;
    const style = { parentId, appearance, opacity: ink.opacity ?? 1, name };
    const single =
      contours.length === 1 && !ink.gradient ? contours[0].segments : null;
    const oval = single && ellipse(single);
    const box = single && (oval ?? rectangle(single));
    if (box) {
      children.push({
        ...createDefaultShapeNode(oval ? "ellipse" : "polygon"),
        ...style,
        width: box.width,
        height: box.height,
        transform: project(box, { x: 0, y: 0 }),
      });
      continue;
    }
    const path: PathNodeDocument = {
      ...style,
      id: createId(),
      type: "path",
      visible: true,
      fillRule: "nonzero",
      contours,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    };
    const bounds = buildNodeCapabilityGeometry(path)?.bbox;
    if (!bounds) return null;
    if (ink.gradient) {
      const fill = linearAppearance(ink.gradient, bounds);
      if (!fill) return null;
      path.appearance = fill;
    }
    path.transform = project(getLocalBoundsCenter(bounds));
    children.push(path);
  }
  return children.length ? children : null;
};
