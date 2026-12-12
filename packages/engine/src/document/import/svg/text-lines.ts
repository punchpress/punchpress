import type { ImportScope, ImportSession } from "./import-session";
import { resolveStyle, type SvgStyle } from "./resolve-styles";
import type { Point } from "./svg-matrix";
import { parseLengthList } from "./svg-values";
import type { TextPathRef } from "./text-on-path";

export interface TextLine {
  path: TextPathRef | null;
  style: SvgStyle;
  text: string;
  x: number;
  y: number;
}

interface DraftLine {
  path: TextPathRef | null;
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
const ALPHABETIC_BASELINES = new Set(["alphabetic", "auto", "baseline"]);
const COLLAPSIBLE_SPACE = /\s+/g;
const PRESERVED_SPACE = /[\n\r\t]/g;

// Splits one `<text>` into single-line runs. A `tspan` that sets `x`, `y`, or
// `dy` after text has been laid starts a new line; per-glyph position lists
// keep only their first value. Hidden runs lay nothing.
export const collectTextLines = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
): TextLine[] => {
  const start = readMove(session, element, scope.style, scope);
  const lines: DraftLine[] = [
    {
      path: null,
      runs: [],
      x: (start.x ?? 0) + start.dx,
      y: (start.y ?? 0) + start.dy,
    },
  ];
  const position = { x: lines[0].x, y: lines[0].y };
  let shifted = isShifted(scope.style);
  const visit = (parent: Element, style: SvgStyle) => {
    for (let node = parent.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 3 || node.nodeType === 4) {
        lines.at(-1)?.runs.push({ style, text: (node as Text).data });
      } else if (node.nodeType === 1) {
        const runStyle = getRunStyle(session, node as Element, style, scope);

        if (runStyle) {
          shifted ||= isShifted(runStyle);
          const move = readMove(session, node as Element, runStyle, scope);
          position.x = (move.x ?? position.x) + move.dx;
          position.y = (move.y ?? position.y) + move.dy;
          placeRun(session, lines, { move, position, scope });

          if ((node as Element).localName === "textPath") {
            (lines.at(-1) as DraftLine).path = findTextPath(
              session,
              node as Element
            );
          }

          visit(node as Element, runStyle);
        }
      }
    }
  };

  visit(element, scope.style);

  if (shifted) {
    approximate(session, scope, "text-baseline");
  }

  return lines.flatMap((line) => finishLine(session, line, scope));
};

// A run element's style, or null when it lays no text: unsupported children
// and runs hidden inside visible text are skipped, and a `textPath` without a
// `<path>` to follow is reported but kept. Runs of hidden text stay, so the
// text imports as a hidden layer.
const getRunStyle = (
  session: ImportSession,
  child: Element,
  style: SvgStyle,
  scope: ImportScope
) => {
  const supported = RUN_ELEMENTS.has(child.localName);

  if (
    !supported ||
    (child.localName === "textPath" && !findTextPath(session, child))
  ) {
    session.report.count({
      element: child.localName,
      kind: "unsupported-element",
      path: scope.path,
    });
  }

  const runStyle = resolveStyle(child, style);

  const hidden =
    runStyle.display === "none" ||
    (runStyle.visibility !== "visible" && style.visibility === "visible");

  return supported && !hidden ? runStyle : null;
};

type Move = ReturnType<typeof readMove>;

// The first value of each position attribute, with units resolved; lists
// and rotations past the first glyph are reported.
const readMove = (
  session: ImportSession,
  element: Element,
  style: SvgStyle,
  scope: ImportScope
) => {
  const read = (name: string, percentOf: number) =>
    parseLengthList(element.getAttribute(name), {
      fontSize: style.fontSize,
      percentOf,
    });
  const x = read("x", scope.viewport.width);
  const y = read("y", scope.viewport.height);
  const dx = read("dx", scope.viewport.width);
  const dy = read("dy", scope.viewport.height);

  if (
    [x, y, dx, dy].some((list) => list.length > 1) ||
    element.hasAttribute("rotate")
  ) {
    approximate(session, scope, "text-position");
  }

  return { dx: dx[0] ?? 0, dy: dy[0] ?? 0, x: x[0], y: y[0] };
};

// Before any ink a run moves the current line; after it, `x`, `y`, or `dy`
// starts a new line. SVG would continue after the previous run when `x` is
// not reset, and `dx` mid-line has no single-line equivalent.
const placeRun = (
  session: ImportSession,
  lines: DraftLine[],
  { move, position, scope }: { move: Move; position: Point; scope: ImportScope }
) => {
  const current = lines.at(-1) as DraftLine;

  if (!current.runs.some((run) => run.text.trim())) {
    current.x = position.x;
    current.y = position.y;
    return;
  }

  const breaks = move.x !== undefined || move.y !== undefined || move.dy !== 0;

  if (breaks) {
    lines.push({ path: null, runs: [], x: position.x, y: position.y });
  }

  if (breaks ? move.x === undefined : move.dx !== 0) {
    approximate(session, scope, "text-position");
  }
};

const approximate = (
  session: ImportSession,
  scope: ImportScope,
  what: "text-baseline" | "text-position"
) => session.report.count({ kind: "approximated", path: scope.path, what });

const isShifted = (style: SvgStyle) =>
  !(
    ALPHABETIC_BASELINES.has(style.dominantBaseline) &&
    ALPHABETIC_BASELINES.has(style.alignmentBaseline)
  );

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

  return [{ path: line.path, style: first.style, text, x: line.x, y: line.y }];
};

const findTextPath = (
  session: ImportSession,
  element: Element
): TextPathRef | null => {
  const href =
    element.getAttribute("href") || element.getAttribute("xlink:href") || "";
  const path = href.startsWith("#")
    ? session.elementsById.get(href.slice(1))
    : undefined;

  return path?.localName === "path"
    ? { path, startOffset: element.getAttribute("startOffset") }
    : null;
};
