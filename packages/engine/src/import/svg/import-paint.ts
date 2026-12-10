import { parseColor } from "@punchpress/punch-schema";
import type {
  Appearance,
  Paint,
  StrokeLayer,
} from "../../appearance/appearance-types";
import {
  buildLinearGradient,
  getGradientStops,
  type PaintGeometry,
} from "./import-gradient";
import type { ImportScope, ImportSession } from "./import-session";
import { getMeanScale } from "./svg-matrix";
import { roundValue } from "./svg-values";

const URL_PAINT = /^url\(\s*['"]?#([^'")]+)['"]?\s*\)\s*(.*)$/;
const CAPS = new Set<StrokeLayer["cap"]>(["butt", "round", "square"]);
const JOINS = new Set<StrokeLayer["join"]>(["bevel", "miter", "round"]);

// Maps the scope's computed fill and stroke onto schema paint layers. Color
// alpha and fill/stroke opacity land on the layer; element opacity stays on
// the node.
export const buildAppearance = (
  session: ImportSession,
  scope: ImportScope,
  geometry: PaintGeometry,
  { fill = true } = {}
): Appearance => {
  const { style } = scope;
  const fillPaint = fill
    ? resolvePaint(session, scope, style.fill, geometry)
    : null;
  const strokePaint = resolvePaint(session, scope, style.stroke, geometry);
  const strokeWidth = roundValue(
    style.strokeWidth * getMeanScale(scope.matrix)
  );

  return {
    fills: fillPaint
      ? [
          {
            enabled: true,
            id: "fill-1",
            opacity: roundValue(fillPaint.opacity * style.fillOpacity),
            paint: fillPaint.paint,
          },
        ]
      : [],
    strokes:
      strokePaint && strokeWidth > 0
        ? [
            {
              align: "center",
              cap: CAPS.has(style.strokeLinecap as StrokeLayer["cap"])
                ? (style.strokeLinecap as StrokeLayer["cap"])
                : "butt",
              enabled: true,
              id: "stroke-1",
              join: JOINS.has(style.strokeLinejoin as StrokeLayer["join"])
                ? (style.strokeLinejoin as StrokeLayer["join"])
                : "miter",
              miterLimit: Math.max(1, style.strokeMiterlimit),
              opacity: roundValue(strokePaint.opacity * style.strokeOpacity),
              paint: strokePaint.paint,
              width: strokeWidth,
            },
          ]
        : [],
  };
};

const resolvePaint = (
  session: ImportSession,
  scope: ImportScope,
  value: string,
  geometry: PaintGeometry
): { opacity: number; paint: Paint } | null => {
  const reference = value.match(URL_PAINT);

  if (!reference) {
    return resolveColor(value === "currentColor" ? scope.style.color : value);
  }

  const [, id, fallback] = reference;
  const server = session.elementsById.get(id);

  if (server?.localName === "linearGradient") {
    const paint = buildLinearGradient(session, server, geometry, scope.path);
    return paint ? { opacity: 1, paint } : null;
  }

  if (server?.localName === "radialGradient") {
    const [first] = getGradientStops(session, server);
    const color = first
      ? {
          opacity: first.opacity,
          paint: { color: first.color, kind: "solid" as const },
        }
      : null;
    reportPaint(session, {
      fallback: first?.color ?? null,
      id,
      paint: "radial-gradient",
    });
    return color;
  }

  const fallbackPaint = resolveColor(fallback);

  if (server?.localName === "pattern") {
    reportPaint(session, {
      fallback:
        fallbackPaint?.paint.kind === "solid"
          ? fallbackPaint.paint.color
          : null,
      id,
      paint: "pattern",
    });
  }

  return fallbackPaint;
};

const resolveColor = (value: string) => {
  const parsed = parseColor(value);

  return parsed
    ? {
        opacity: parsed.opacity,
        paint: { color: parsed.color, kind: "solid" as const },
      }
    : null;
};

const reportPaint = (
  session: ImportSession,
  issue: {
    fallback: string | null;
    id: string;
    paint: "pattern" | "radial-gradient";
  }
) => {
  const reported = session.report.issues.some(
    (entry) => entry.kind === "unsupported-paint" && entry.id === issue.id
  );

  if (!reported) {
    session.report.add({ kind: "unsupported-paint", ...issue });
  }
};
