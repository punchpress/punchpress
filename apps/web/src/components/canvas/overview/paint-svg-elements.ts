import type { SvgElement } from "@punchpress/engine";
import type { CompositeLayers } from "../composite/composite-layers";

export type OverviewContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

type Attributes = SvgElement["attributes"];

interface PaintScope {
  defs: ReadonlyMap<string, SvgElement>;
  fill: string;
  layers: CompositeLayers;
}

export const paintSvgElements = (
  context: OverviewContext,
  elements: readonly SvgElement[],
  layers: CompositeLayers,
  scope: PaintScope = { defs: new Map(), fill: "#000000", layers }
) => {
  for (const element of elements) paintElement(context, element, scope);
};

export const paintIsolated = (
  context: OverviewContext,
  layers: CompositeLayers,
  opacity: number,
  paint: (context: OverviewContext) => void
) => {
  const layer = layers.acquire();
  layer.context.setTransform(context.getTransform());
  paint(layer.context);
  context.save();
  context.resetTransform();
  context.globalAlpha = opacity;
  layers.draw(context, layer);
  context.restore();
  layers.release(layer);
};

const paintElement = (
  context: OverviewContext,
  element: SvgElement,
  scope: PaintScope
) => {
  const { attributes, tag } = element;
  if (tag === "defs") return;
  if (tag !== "g" && tag !== "path") {
    throw new Error(`Overview cannot paint <${tag}>`);
  }

  const opacity = readNumber(attributes, "opacity", 1);
  if (opacity <= 0) return;

  const paint = (target: OverviewContext) => {
    target.save();
    applyTransform(target, attributes.transform);
    if (tag === "g") {
      paintSvgElements(target, element.children ?? [], scope.layers, {
        ...scope,
        defs: collectDefs(element, scope.defs),
        fill: attributes.fill ?? scope.fill,
      });
    } else {
      paintPath(target, attributes, scope);
    }
    target.restore();
  };

  if (opacity < 1 || attributes.mask) {
    paintIsolated(context, scope.layers, opacity, paint);
  } else {
    paint(context);
  }
};

const paintPath = (
  context: OverviewContext,
  attributes: Attributes,
  scope: PaintScope
) => {
  const path = new Path2D(attributes.d);
  const fill = attributes.fill ?? scope.fill;
  const stroke = attributes.stroke ?? "none";
  const clip = getReference(attributes["clip-path"], scope.defs);
  if (clip) {
    for (const child of clip.children ?? []) {
      context.clip(
        new Path2D(child.attributes.d),
        readFillRule(child.attributes["clip-rule"])
      );
    }
  }

  if (fill !== "none") {
    context.globalAlpha = readNumber(attributes, "fill-opacity", 1);
    context.fillStyle = resolvePaint(context, fill, scope.defs);
    context.fill(path, readFillRule(attributes["fill-rule"]));
  }
  if (stroke !== "none") {
    context.globalAlpha = readNumber(attributes, "stroke-opacity", 1);
    context.strokeStyle = resolvePaint(context, stroke, scope.defs);
    context.lineWidth = readNumber(attributes, "stroke-width", 1);
    context.lineCap = (attributes["stroke-linecap"] ?? "butt") as CanvasLineCap;
    context.lineJoin = (attributes["stroke-linejoin"] ??
      "miter") as CanvasLineJoin;
    context.miterLimit = readNumber(attributes, "stroke-miterlimit", 4);
    context.stroke(path);
  }

  const mask = getReference(attributes.mask, scope.defs);
  const hole = mask?.children?.find((child) => child.tag === "path");
  if (hole) {
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-out";
    context.fill(
      new Path2D(hole.attributes.d),
      readFillRule(hole.attributes["fill-rule"])
    );
  }
};

const resolvePaint = (
  context: OverviewContext,
  value: string,
  defs: PaintScope["defs"]
): CanvasGradient | string => {
  const gradient = getReference(value, defs);
  if (!gradient) return value;

  const { attributes, children = [] } = gradient;
  const matrix = parseTransform(attributes.gradientTransform);
  const start = mapPoint(matrix, attributes.x1, attributes.y1);
  const end = mapPoint(matrix, attributes.x2, attributes.y2);
  const normal = mapPoint(
    matrix,
    Number(attributes.x1) - (Number(attributes.y2) - Number(attributes.y1)),
    Number(attributes.y1) + (Number(attributes.x2) - Number(attributes.x1))
  );
  const band = { x: normal.x - start.x, y: normal.y - start.y };
  const length = band.x ** 2 + band.y ** 2;
  const along = length
    ? ((end.x - start.x) * band.x + (end.y - start.y) * band.y) / length
    : 0;
  const result = context.createLinearGradient(
    start.x,
    start.y,
    end.x - band.x * along,
    end.y - band.y * along
  );
  for (const { attributes: stop } of children) {
    result.addColorStop(
      Math.max(0, Math.min(1, Number(stop.offset))),
      withAlpha(stop["stop-color"], readNumber(stop, "stop-opacity", 1))
    );
  }
  return result;
};

let transformParser: SVGGElement | null = null;

const parseTransform = (value = "") => {
  transformParser ??= document.createElementNS(
    "http://www.w3.org/2000/svg",
    "g"
  );
  transformParser.setAttribute("transform", value);
  return DOMMatrix.fromMatrix(
    transformParser.transform.baseVal.consolidate()?.matrix
  );
};

const mapPoint = (
  { a, b, c, d, e, f }: DOMMatrixReadOnly,
  x: number | string,
  y: number | string
) => ({
  x: a * Number(x) + c * Number(y) + e,
  y: b * Number(x) + d * Number(y) + f,
});

const applyTransform = (context: OverviewContext, value?: string) => {
  if (value) {
    context.setTransform(
      context.getTransform().multiply(parseTransform(value))
    );
  }
};

const collectDefs = (element: SvgElement, outer: PaintScope["defs"]) => {
  const own = (element.children ?? [])
    .filter((child) => child.tag === "defs")
    .flatMap((child) => child.children ?? []);
  return own.length
    ? new Map([
        ...outer,
        ...own.map((def) => [def.attributes.id, def] as const),
      ])
    : outer;
};

const getReference = (value: string | undefined, defs: PaintScope["defs"]) => {
  if (!value?.startsWith("url(#")) return null;
  const target = defs.get(value.slice(5, -1));
  if (!target) throw new Error(`Overview is missing ${value}`);
  return target;
};

const withAlpha = (color: string, opacity: number) =>
  opacity >= 1
    ? color
    : color +
      Math.round(Math.max(0, opacity) * 255)
        .toString(16)
        .padStart(2, "0");

const readNumber = (attributes: Attributes, name: string, fallback: number) =>
  attributes[name] === undefined ? fallback : Number(attributes[name]);

const readFillRule = (value?: string): CanvasFillRule =>
  value === "evenodd" ? "evenodd" : "nonzero";
