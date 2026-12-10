import type { ImportScope, ImportSession } from "./import-session";
import {
  readDeclarations,
  resolveStyle,
  type SvgStyle,
} from "./resolve-styles";
import { parseLengthList } from "./svg-values";

export interface TextLine {
  style: SvgStyle;
  text: string;
  x: number;
  y: number;
}

interface DraftLine {
  runs: Array<{ style: SvgStyle; text: string }>;
  x: number;
  y: number;
}

const RUN_ELEMENTS = new Set(["a", "textPath", "tspan"]);
const RUN_STYLE_KEYS = [
  "fill",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "stroke",
] as const;
const BASELINE_PROPERTIES = ["alignment-baseline", "dominant-baseline"];
const ALPHABETIC_BASELINES = new Set([
  "alphabetic",
  "auto",
  "baseline",
  "inherit",
]);
const COLLAPSIBLE_SPACE = /\s+/g;
const PRESERVED_SPACE = /[\n\r\t]/g;

// Splits one `<text>` into single-line runs. A `tspan` that sets `x`, `y`, or
// `dy` after text has been laid starts a new line; per-glyph position lists
// keep only their first value. Hidden (`display: none`) runs lay nothing.
export const collectTextLines = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
): TextLine[] => {
  const position = { x: 0, y: 0 };
  const lines: DraftLine[] = [];
  const approximate = (what: "text-baseline" | "text-position") =>
    session.report.count({ kind: "approximated", path: scope.path, what });
  const moveTo = (positioned: Element, style: SvgStyle) => {
    const read = (name: string, percentOf: number) =>
      parseLengthList(positioned.getAttribute(name), {
        fontSize: style.fontSize,
        percentOf,
      });
    const x = read("x", scope.viewport.width);
    const y = read("y", scope.viewport.height);
    const dx = read("dx", scope.viewport.width);
    const dy = read("dy", scope.viewport.height);

    if (
      [x, y, dx, dy].some((list) => list.length > 1) ||
      positioned.hasAttribute("rotate")
    ) {
      approximate("text-position");
    }

    if (hasShiftedBaseline(positioned)) {
      approximate("text-baseline");
    }

    position.x = (x[0] ?? position.x) + (dx[0] ?? 0);
    position.y = (y[0] ?? position.y) + (dy[0] ?? 0);

    return {
      breaks: x.length > 0 || y.length > 0 || (dy[0] ?? 0) !== 0,
      setsX: x.length > 0,
      shifts: (dx[0] ?? 0) !== 0,
    };
  };
  const visit = (parent: Element, style: SvgStyle) => {
    for (let node = parent.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 3 || node.nodeType === 4) {
        lines.at(-1)?.runs.push({ style, text: (node as Text).data });
        continue;
      }

      if (node.nodeType !== 1) {
        continue;
      }

      const child = node as Element;

      if (!RUN_ELEMENTS.has(child.localName)) {
        session.report.count({
          element: child.localName,
          kind: "unsupported-element",
          path: scope.path,
        });
        continue;
      }

      const childStyle = resolveStyle(child, style);

      if (childStyle.display === "none") {
        continue;
      }

      if (child.localName === "textPath") {
        session.report.count({
          element: "textPath",
          kind: "unsupported-element",
          path: scope.path,
        });
      }

      const current = lines.at(-1) as DraftLine;
      const move = moveTo(child, childStyle);

      if (!current.runs.some((run) => run.text.trim())) {
        current.x = position.x;
        current.y = position.y;
      } else if (move.breaks) {
        lines.push({ runs: [], x: position.x, y: position.y });

        // SVG continues after the previous run when `x` is not reset.
        if (!move.setsX) {
          approximate("text-position");
        }
      } else if (move.shifts) {
        approximate("text-position");
      }

      visit(child, childStyle);
    }
  };

  moveTo(element, scope.style);
  lines.push({ runs: [], x: position.x, y: position.y });
  visit(element, scope.style);

  return lines.flatMap((line) => finishLine(session, line, scope));
};

const hasShiftedBaseline = (element: Element) => {
  const declarations = readDeclarations(element, BASELINE_PROPERTIES);

  return BASELINE_PROPERTIES.some((name) => {
    const value = declarations.get(name)?.toLowerCase();
    return value !== undefined && !ALPHABETIC_BASELINES.has(value);
  });
};

const finishLine = (
  session: ImportSession,
  line: DraftLine,
  scope: ImportScope
): TextLine[] => {
  const inked = line.runs.filter((run) => run.text.trim());

  if (inked.length === 0) {
    return [];
  }

  const preserve = scope.style.xmlSpace === "preserve";
  const joined = line.runs.map((run) => run.text).join("");
  const text = preserve
    ? joined.replace(PRESERVED_SPACE, " ")
    : joined.replace(COLLAPSIBLE_SPACE, " ").trim();
  const [first] = inked;

  if (
    inked.some((run) =>
      RUN_STYLE_KEYS.some((key) => run.style[key] !== first.style[key])
    )
  ) {
    session.report.count({
      kind: "approximated",
      path: scope.path,
      what: "mixed-run-style",
    });
  }

  return [{ style: first.style, text, x: line.x, y: line.y }];
};
