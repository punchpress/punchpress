import { parseLength, parseNumberList } from "./svg-values";

interface Viewport {
  height: number;
  width: number;
}

const length = (element: Element, name: string, percentOf: number) =>
  parseLength(element.getAttribute(name), { percentOf }) ?? 0;

const ellipseData = (cx: number, cy: number, rx: number, ry: number) => {
  if (rx <= 0 || ry <= 0) {
    return null;
  }

  return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
};

const rectData = (element: Element, viewport: Viewport) => {
  const x = length(element, "x", viewport.width);
  const y = length(element, "y", viewport.height);
  const width = length(element, "width", viewport.width);
  const height = length(element, "height", viewport.height);
  const rxValue = parseLength(element.getAttribute("rx"), {
    percentOf: viewport.width,
  });
  const ryValue = parseLength(element.getAttribute("ry"), {
    percentOf: viewport.height,
  });
  const rx = Math.min(width / 2, Math.max(0, rxValue ?? ryValue ?? 0));
  const ry = Math.min(height / 2, Math.max(0, ryValue ?? rxValue ?? 0));

  if (width <= 0 || height <= 0) {
    return null;
  }

  if (rx === 0 || ry === 0) {
    return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
  }

  return [
    `M${x + rx} ${y}H${x + width - rx}`,
    `A${rx} ${ry} 0 0 1 ${x + width} ${y + ry}V${y + height - ry}`,
    `A${rx} ${ry} 0 0 1 ${x + width - rx} ${y + height}H${x + rx}`,
    `A${rx} ${ry} 0 0 1 ${x} ${y + height - ry}V${y + ry}`,
    `A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`,
  ].join("");
};

const pointsData = (element: Element, closed: boolean) => {
  const values = parseNumberList(element.getAttribute("points"));
  const pairs: string[] = [];

  for (let index = 0; index + 1 < values.length; index += 2) {
    pairs.push(`${values[index]} ${values[index + 1]}`);
  }

  return pairs.length < 2 ? null : `M${pairs.join("L")}${closed ? "Z" : ""}`;
};

// SVG basic shapes as path data, or null for shapes with no extent.
export const SHAPE_PATH_DATA: Record<
  string,
  (element: Element, viewport: Viewport) => string | null
> = {
  circle: (element, viewport) => {
    const r = length(
      element,
      "r",
      Math.hypot(viewport.width, viewport.height) / Math.SQRT2
    );
    return ellipseData(
      length(element, "cx", viewport.width),
      length(element, "cy", viewport.height),
      r,
      r
    );
  },
  ellipse: (element, viewport) =>
    ellipseData(
      length(element, "cx", viewport.width),
      length(element, "cy", viewport.height),
      length(element, "rx", viewport.width),
      length(element, "ry", viewport.height)
    ),
  line: (element, viewport) =>
    `M${length(element, "x1", viewport.width)} ${length(element, "y1", viewport.height)}L${length(element, "x2", viewport.width)} ${length(element, "y2", viewport.height)}`,
  path: (element) => element.getAttribute("d")?.trim() || null,
  polygon: (element) => pointsData(element, true),
  polyline: (element) => pointsData(element, false),
  rect: rectData,
};
