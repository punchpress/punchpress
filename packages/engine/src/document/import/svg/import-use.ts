import { importElement, importGroup } from "./import-elements";
import type { ImportScope, ImportSession } from "./import-session";
import { resolveStyle, type SvgStyle } from "./resolve-styles";
import { multiply, translate } from "./svg-matrix";
import { parseLength } from "./svg-values";
import { fitBox, readViewBox } from "./svg-viewport";

// `<use>` imports its target in place, as if wrapped in a group carrying the
// use's own opacity and display: the target inherits the use's style and sits
// under its x/y. Cycles are cut; expansion counts against the element budget.
export const importUse = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => {
  const href =
    element.getAttribute("href") || element.getAttribute("xlink:href") || "";
  const target = href.startsWith("#")
    ? session.elementsById.get(href.slice(1))
    : null;

  if (!target || session.activeUses.has(element)) {
    session.report.count({
      element: "use",
      kind: "unsupported-element",
      path: scope.path,
    });
    return;
  }

  const placed = {
    ...scope,
    matrix: multiply(
      scope.matrix,
      translate(
        readLength(element, "x", scope.viewport.width) ?? 0,
        readLength(element, "y", scope.viewport.height) ?? 0
      )
    ),
  };

  session.activeUses.add(element);

  try {
    if (target.localName === "symbol") {
      importSymbol(session, target, element, placed);
    } else {
      importElement(session, target, placed, scope.style);
    }
  } finally {
    session.activeUses.delete(element);
  }
};

export const applyUseStyle = (style: SvgStyle, useStyle?: SvgStyle) => {
  if (!useStyle) {
    return style;
  }

  return {
    ...style,
    display: useStyle.display === "none" ? "none" : style.display,
    opacity: style.opacity * useStyle.opacity,
  };
};

// A symbol's viewBox fits into the use's width/height, which default to the
// symbol's own and then to 100% of the viewport.
const importSymbol = (
  session: ImportSession,
  symbol: Element,
  use: Element,
  scope: ImportScope
) => {
  const viewBox = readViewBox(symbol);
  const size = {
    height:
      readLength(use, "height", scope.viewport.height) ??
      readLength(symbol, "height", scope.viewport.height) ??
      scope.viewport.height,
    width:
      readLength(use, "width", scope.viewport.width) ??
      readLength(symbol, "width", scope.viewport.width) ??
      scope.viewport.width,
  };

  importGroup(session, symbol, {
    ...scope,
    matrix: viewBox
      ? multiply(
          scope.matrix,
          fitBox(
            symbol.getAttribute("preserveAspectRatio"),
            viewBox,
            size,
            viewBox
          )
        )
      : scope.matrix,
    style: applyUseStyle(resolveStyle(symbol, scope.style), scope.style),
    viewport: viewBox
      ? { height: viewBox.height, width: viewBox.width }
      : scope.viewport,
  });
};

const readLength = (element: Element, name: string, percentOf: number) =>
  parseLength(element.getAttribute(name), { percentOf });
