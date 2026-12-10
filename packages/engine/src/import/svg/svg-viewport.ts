import {
  IDENTITY,
  type Matrix,
  multiply,
  scale,
  translate,
} from "./svg-matrix";
import { parseLength, parseNumberList } from "./svg-values";

export interface Size {
  height: number;
  width: number;
}

const ALIGN_FACTORS: Record<string, number> = { Max: 1, Mid: 0.5, Min: 0 };
const WHITESPACE = /\s+/;

// An `<svg>` element's viewport: its outer size, the user-space size its
// children measure percentages against, and the matrix from user space into
// the viewport (viewBox + preserveAspectRatio + x/y).
export const getViewport = (element: Element, parent: Size) => {
  const viewBox = parseNumberList(element.getAttribute("viewBox"));
  const hasViewBox = viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0;
  const width =
    parseLength(element.getAttribute("width"), { percentOf: parent.width }) ??
    (hasViewBox ? viewBox[2] : parent.width);
  const height =
    parseLength(element.getAttribute("height"), { percentOf: parent.height }) ??
    (hasViewBox ? viewBox[3] : parent.height);
  const offset = translate(
    parseLength(element.getAttribute("x"), { percentOf: parent.width }) ?? 0,
    parseLength(element.getAttribute("y"), { percentOf: parent.height }) ?? 0
  );

  if (!hasViewBox) {
    return {
      matrix: offset,
      size: { height, width },
      userSize: { height, width },
    };
  }

  const [minX, minY, boxWidth, boxHeight] = viewBox;

  return {
    matrix: multiply(
      offset,
      fitBox(
        element.getAttribute("preserveAspectRatio"),
        { height: boxHeight, width: boxWidth },
        { height, width },
        { x: minX, y: minY }
      )
    ),
    size: { height, width },
    userSize: { height: boxHeight, width: boxWidth },
  };
};

// Scales `box` into `into` per an SVG `preserveAspectRatio` value.
export const fitBox = (
  value: string | null,
  box: Size,
  into: Size,
  origin = { x: 0, y: 0 }
): Matrix => {
  if (!(box.width > 0 && box.height > 0)) {
    return IDENTITY;
  }

  const [align = "xMidYMid", mode = "meet"] = (value ?? "")
    .trim()
    .split(WHITESPACE)
    .filter(Boolean);
  const scaleX = into.width / box.width;
  const scaleY = into.height / box.height;

  if (align === "none") {
    return multiply(scale(scaleX, scaleY), translate(-origin.x, -origin.y));
  }

  const uniform =
    mode === "slice" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const alignX =
    (into.width - box.width * uniform) *
    (ALIGN_FACTORS[align.slice(1, 4)] ?? 0.5);
  const alignY =
    (into.height - box.height * uniform) *
    (ALIGN_FACTORS[align.slice(5, 8)] ?? 0.5);

  return multiply(
    multiply(translate(alignX, alignY), scale(uniform)),
    translate(-origin.x, -origin.y)
  );
};
