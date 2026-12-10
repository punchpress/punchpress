import type { ImportScope, ImportSession } from "./import-session";
import { resolveStyle, type SvgStyle } from "./resolve-styles";
import { parseNumberList } from "./svg-values";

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
const COLLAPSIBLE_SPACE = /\s+/g;
const PRESERVED_SPACE = /[\n\r\t]/g;

// Splits one `<text>` into single-line runs. A `tspan` that sets `x`, `y`, or
// `dy` after text has been laid starts a new line; per-glyph position lists
// keep only their first value.
export const collectTextLines = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
): TextLine[] => {
  const position = { x: 0, y: 0 };
  const lines: DraftLine[] = [];
  const moveTo = (positioned: Element) => {
    const x = parseNumberList(positioned.getAttribute("x"));
    const y = parseNumberList(positioned.getAttribute("y"));
    const dy = parseNumberList(positioned.getAttribute("dy"));

    if (x.length > 1 || y.length > 1 || positioned.hasAttribute("rotate")) {
      session.report.count({
        kind: "approximated",
        path: scope.path,
        what: "text-position",
      });
    }

    position.x = x[0] ?? position.x;
    position.y = (y[0] ?? position.y) + (dy[0] ?? 0);

    return x.length > 0 || y.length > 0 || (dy[0] ?? 0) !== 0;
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

      if (child.localName === "textPath") {
        session.report.count({
          element: "textPath",
          kind: "unsupported-element",
          path: scope.path,
        });
      }

      const current = lines.at(-1) as DraftLine;

      if (moveTo(child)) {
        if (current.runs.some((run) => run.text.trim())) {
          lines.push({ runs: [], x: position.x, y: position.y });
        } else {
          current.x = position.x;
          current.y = position.y;
        }
      }

      visit(child, resolveStyle(child, style));
    }
  };

  moveTo(element);
  lines.push({ runs: [], x: position.x, y: position.y });
  visit(element, scope.style);

  return lines.flatMap((line) => finishLine(session, line, scope));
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
