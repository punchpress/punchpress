import { createHeadlessPaperCompiler } from "../../headless-paper-compiler";
import { format } from "../../math";
import type { SvgElement } from "../appearance-elements";
import type { AppearanceObject, AppearancePath } from "../appearance-types";

type Depth = NonNullable<AppearanceObject["extrusions"]>[number];
type Point = { x: number; y: number };
type Cubic = [Point, Point, Point, Point];
const compiler = createHeadlessPaperCompiler();
const curvesByPath = new WeakMap<AppearancePath, Cubic[]>();

const readCurves = (path: AppearancePath): Cubic[] => {
  const cached = curvesByPath.get(path);
  if (cached) return cached;
  const curves = compiler.run<Cubic[]>((scope) => {
    const item = scope.PathItem.create(path.d);
    const m = path.layoutMatrix;
    if (m) item.transform(new scope.Matrix(m.a, m.b, m.c, m.d, m.e, m.f));
    const contours = item.className === "CompoundPath" ? item.children : [item];
    const result: Cubic[] = [];
    for (const contour of contours) {
      contour.closed = true;
      for (const curve of contour.curves) {
        const [a, b, c, d, e, f, g, h] = curve.values;
        result.push([
          { x: a, y: b },
          { x: c, y: d },
          { x: e, y: f },
          { x: g, y: h },
        ]);
      }
    }
    return result;
  });
  curvesByPath.set(path, curves);
  return curves;
};

const mix = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const split = ([a, b, c, d]: Cubic, t: number): [Cubic, Cubic] => {
  const ab = mix(a, b, t),
    bc = mix(b, c, t),
    cd = mix(c, d, t);
  const p = mix(ab, bc, t),
    q = mix(bc, cd, t),
    r = mix(p, q, t);
  return [
    [a, ab, p, r],
    [r, q, cd, d],
  ];
};
const cross = (p: Point, v: Point) => p.x * v.y - p.y * v.x;

const breaks = (curve: Cubic, v: Point) => {
  const [p, q, r, s] = curve.map((point) => cross(point, v));
  const a = s - 3 * r + 3 * q - p,
    b = 2 * (r - 2 * q + p),
    c = q - p;
  const disc = b * b - 4 * a * c;
  const roots =
    Math.abs(a) < 1e-9
      ? [-c / b]
      : [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)];
  return roots.filter((t) => t > 0 && t < 1).sort((u, w) => u - w);
};
const point = (p: Point, v?: Point) =>
  format(p.x + (v?.x ?? 0)) + " " + format(p.y + (v?.y ?? 0));
const strip = ([a, b, c, d]: Cubic, v: Point): string => {
  const winding = cross(d, v) - cross(a, v);
  if (Math.abs(winding) < 1e-8) return "";
  if (winding < 0) return strip([d, c, b, a], v);
  return `M${point(a)}C${point(b)} ${point(c)} ${point(d)}L${point(d, v)}C${point(c, v)} ${point(b, v)} ${point(a, v)}Z`;
};

const sweep = (curve: Cubic, v: Point) => {
  let rest = curve,
    previous = 0,
    result = "";
  for (const t of breaks(curve, v)) {
    const [left, right] = split(rest, (t - previous) / (1 - previous));
    result += strip(left, v);
    rest = right;
    previous = t;
  }
  return result + strip(rest, v);
};

const MAX_CACHED_EXTRUSION_OFFSETS = 8;
const sidesByPaths = new WeakMap<
  readonly AppearancePath[],
  Map<string, string>
>();

const getExtrusionSidesPath = (
  paths: readonly AppearancePath[],
  faces: readonly AppearancePath[],
  depth: Depth
) => {
  let byOffset = sidesByPaths.get(paths);

  if (!byOffset) {
    byOffset = new Map();
    sidesByPaths.set(paths, byOffset);
  }

  const key = `${depth.x}:${depth.y}`;
  const cached = byOffset.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const curves = faces.flatMap(readCurves);
  const sides = curves.map((curve) => sweep(curve, depth)).join("");

  if (byOffset.size >= MAX_CACHED_EXTRUSION_OFFSETS) {
    const oldestKey = byOffset.keys().next().value;

    if (oldestKey !== undefined) {
      byOffset.delete(oldestKey);
    }
  }

  byOffset.set(key, sides);

  return sides;
};

export const buildExtrusions = (
  paths: readonly AppearancePath[],
  depths: readonly Depth[]
): SvgElement[] => {
  const faces = paths.filter((path) => path.d.trim());

  return depths.map((depth): SvgElement => {
    const backFaces: SvgElement[] = faces.map((path) => {
      const attributes: Record<string, string> = {
        d: path.d,
        "fill-rule": path.fillRule ?? "nonzero",
      };
      if (path.transform) {
        attributes.transform = path.transform;
      }
      return {
        attributes,
        key: path.key,
        tag: "path",
      };
    });
    const children: SvgElement[] = [
      {
        attributes: {
          transform: `translate(${format(depth.x)} ${format(depth.y)})`,
        },
        children: backFaces,
        key: "back",
        tag: "g",
      },
      {
        attributes: {
          d: getExtrusionSidesPath(paths, faces, depth),
          "fill-rule": "nonzero",
        },
        key: "sides",
        tag: "path",
      },
    ];
    return {
      attributes: { fill: depth.color, opacity: String(depth.opacity) },
      children,
      key: "extrusion-" + depth.id,
      tag: "g",
    };
  });
};
