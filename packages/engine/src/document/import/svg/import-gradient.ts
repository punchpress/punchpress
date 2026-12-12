import { parseColor } from "@punchpress/punch-schema";
import type { Paint } from "../../../appearance/appearance-types";
import type { ImportScope, ImportSession } from "./import-session";
import { getChildElements } from "./parse-xml";
import { parseUnit, readDeclarations } from "./resolve-styles";
import {
  applyMatrix,
  type Matrix,
  multiply,
  parseTransform,
} from "./svg-matrix";
import { parseLength, roundValue } from "./svg-values";

export interface Box {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

// Where a paint lands: the element's box in its own user space (for
// `objectBoundingBox` units), and the node's paint box in the space `matrix`
// maps user space into, which the schema normalizes gradient points against.
export interface PaintGeometry {
  matrix: Matrix;
  userBox: Box;
  worldBox: Box;
}

interface Stop {
  color: string;
  offset: number;
  opacity: number;
}

const MAX_STOPS = 8;
const MAX_HREF_DEPTH = 8;
const STOP_PROPERTIES = ["stop-color", "stop-opacity"];

export const getGradientStops = (session: ImportSession, element: Element) => {
  const chain = getHrefChain(session, element);
  const owner = chain.find((entry) =>
    getChildElements(entry).some((child) => child.localName === "stop")
  );

  return owner ? readStops(owner) : [];
};

// Builds a schema `linear-gradient` from an SVG `<linearGradient>`, following
// `href` for inherited stops and attributes.
export const buildLinearGradient = (
  session: ImportSession,
  element: Element,
  geometry: PaintGeometry,
  scope: ImportScope
): Paint | null => {
  const stops = normalizeStops(getGradientStops(session, element));

  if (stops.length === 0) {
    return null;
  }

  if (stops.length === 1) {
    return { color: stops[0].color, kind: "solid" };
  }

  const chain = getHrefChain(session, element);
  const read = (name: string) =>
    chain
      .map((entry) => entry.getAttribute(name))
      .find((value) => value !== null && value !== "") ?? null;

  if ((read("spreadMethod") ?? "pad") !== "pad") {
    session.report.count({
      kind: "approximated",
      path: scope.path,
      what: "gradient-spread",
    });
  }

  const userSpace = read("gradientUnits") === "userSpaceOnUse";
  // Bounding-box units read `50%` as 0.5; user-space percentages are of the
  // viewport.
  const coordinate = (name: string, fallback: string) => {
    const extent = name.startsWith("x")
      ? scope.viewport.width
      : scope.viewport.height;
    return (
      parseLength(read(name) ?? fallback, {
        percentOf: userSpace ? extent : 1,
      }) ?? 0
    );
  };
  const box = geometry.userBox;
  const unitSpace: Matrix = userSpace
    ? [1, 0, 0, 1, 0, 0]
    : [box.maxX - box.minX, 0, 0, box.maxY - box.minY, box.minX, box.minY];
  const toWorld = multiply(
    multiply(geometry.matrix, unitSpace),
    parseTransform(read("gradientTransform"))
  );
  const normalize = (x: number, y: number) =>
    normalizePoint(applyMatrix(toWorld, { x, y }), geometry.worldBox);

  return {
    end: normalize(coordinate("x2", "100%"), coordinate("y2", "0%")),
    kind: "linear-gradient",
    start: normalize(coordinate("x1", "0%"), coordinate("y1", "0%")),
    stops: stops.map((stop, index) => ({
      color: stop.color,
      id: `stop-${index + 1}`,
      offset: roundValue(stop.offset),
      opacity: roundValue(stop.opacity),
    })),
  };
};

const getHrefChain = (session: ImportSession, element: Element) => {
  const chain = [element];

  while (chain.length < MAX_HREF_DEPTH) {
    const href =
      chain.at(-1)?.getAttribute("href") ||
      chain.at(-1)?.getAttribute("xlink:href");
    const next = href?.startsWith("#")
      ? session.elementsById.get(href.slice(1))
      : null;

    if (!next || chain.includes(next)) {
      break;
    }

    chain.push(next);
  }

  return chain;
};

const readStops = (element: Element): Stop[] => {
  return getChildElements(element)
    .filter((child) => child.localName === "stop")
    .map((stop) => {
      const style = readDeclarations(stop, STOP_PROPERTIES);
      const parsed = parseColor(style.get("stop-color") ?? "#000000");
      const opacity = parseUnit(style.get("stop-opacity") ?? "1");
      const offset = stop.getAttribute("offset") ?? "0";

      return {
        color: parsed?.color ?? "#000000",
        offset: offset.trim().endsWith("%")
          ? Number.parseFloat(offset) / 100
          : Number.parseFloat(offset),
        opacity: (parsed?.opacity ?? 0) * (opacity ?? 1),
      };
    });
};

// SVG clamps offsets to 0..1 and never lets one fall below the previous.
// More stops than the schema holds are subsampled evenly.
const normalizeStops = (stops: Stop[]) => {
  let previous = 0;
  const clamped = stops.map((stop) => {
    const offset = Math.max(previous, clampUnit(stop.offset));
    previous = offset;
    return { ...stop, offset, opacity: clampUnit(stop.opacity) };
  });

  if (clamped.length <= MAX_STOPS) {
    return clamped;
  }

  return Array.from(
    { length: MAX_STOPS },
    (_, index) =>
      clamped[Math.round((index * (clamped.length - 1)) / (MAX_STOPS - 1))]
  );
};

const normalizePoint = ({ x, y }: { x: number; y: number }, box: Box) => {
  const width = box.maxX - box.minX;
  const height = box.maxY - box.minY;

  return {
    x: roundValue(width > 0 ? (x - box.minX) / width : 0.5),
    y: roundValue(height > 0 ? (y - box.minY) / height : 0.5),
  };
};

const clampUnit = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
