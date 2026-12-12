import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import { createId } from "../../../nodes/text/model";
import { buildAppearance } from "./import-paint";
import {
  getElementName,
  type ImportScope,
  type ImportSession,
  isHidden,
} from "./import-session";
import type { SvgStyle } from "./resolve-styles";
import {
  applyMatrix,
  decompose,
  IDENTITY,
  isSingular,
  multiply,
  rotate,
} from "./svg-matrix";
import { placeNode, roundValue } from "./svg-values";
import { collectTextLines, type TextLine } from "./text-lines";
import { type PathPlacement, placeOnPath } from "./text-on-path";

// Without font metrics, advance width and ink box are estimated from the
// font size. The pivot is the engine's rotation center: roughly mid
// cap-height above the baseline.
const AVERAGE_ADVANCE_EM = 0.55;
const ASCENT_EM = 0.75;
const DESCENT_EM = 0.25;
const PIVOT_EM = 0.35;

const WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "ExtraLight",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "SemiBold",
  700: "Bold",
  800: "ExtraBold",
  900: "Black",
};
const WEIGHT_KEYWORDS: Record<string, number> = {
  bold: 700,
  bolder: 700,
  lighter: 300,
  normal: 400,
};
const QUOTES = /^['"]|['"]$/g;
const WHITESPACE = /\s+/g;

// One `<text>` becomes one text node per line; several lines share a group
// named for the element, since Punch Press text is single-line.
export const importText = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => {
  const lines = collectTextLines(session, element, scope);

  if (lines.length === 0) {
    return;
  }

  if (isSingular(scope.matrix)) {
    session.report.count({ kind: "empty-geometry", path: scope.path });
    return;
  }

  if (lines.length === 1) {
    session.addNode(
      createTextNode(session, lines[0], scope, scope.style.opacity)
    );
    return;
  }

  const group = {
    id: createId(),
    name: getElementName(element) ?? "Text",
    opacity: scope.style.opacity,
    parentId: scope.parentId,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    type: "group",
    visible: !isHidden(scope.style),
  };

  session.addNode(group);

  for (const line of lines) {
    session.addNode(
      createTextNode(session, line, { ...scope, parentId: group.id }, 1)
    );
  }
};

const createTextNode = (
  session: ImportSession,
  line: TextLine,
  scope: ImportScope,
  opacity: number
) => {
  const { style } = line;
  const size = style.fontSize;
  const advance =
    line.text.length * size * AVERAGE_ADVANCE_EM +
    Math.max(0, line.text.length - 1) * style.letterSpacing;
  const anchorShift =
    { end: -advance / 2, middle: 0, start: advance / 2 }[style.textAnchor] ??
    advance / 2;
  const onPath = line.path
    ? placeOnPath(session, line.path, {
        advance,
        anchorShift,
        glyphAdvance: size * AVERAGE_ADVANCE_EM,
        halfHeight: (size * (ASCENT_EM + DESCENT_EM)) / 2,
      })
    : null;
  const anchor = onPath?.origin ?? { x: line.x + anchorShift, y: line.y };
  const matrix =
    onPath?.kind === "arch"
      ? multiply(scope.matrix, rotate(onPath.rotation, anchor.x, anchor.y))
      : scope.matrix;
  const { rotation, scaleX, scaleY, skewed } = decompose(matrix);
  const meanScale = Math.sqrt(Math.abs(scaleX * scaleY));
  const fontSize = roundValue(size * meanScale);

  if (onPath || anchorShift !== 0) {
    session.report.count({
      kind: "approximated",
      path: scope.path,
      what: onPath ? "text-path" : "text-position",
    });
  }

  if (skewed) {
    session.report.count({
      kind: "approximated",
      path: scope.path,
      what: "skew",
    });
  }

  const userBox = getUserBox(anchor, { advance, onPath, size });
  const corners = [
    { x: userBox.minX, y: userBox.minY },
    { x: userBox.maxX, y: userBox.minY },
    { x: userBox.minX, y: userBox.maxY },
    { x: userBox.maxX, y: userBox.maxY },
  ].map((point) => applyMatrix(matrix, point));
  const id = createId();

  session.coverPoints(id, corners);

  return {
    // The node keeps the rotation and flips, so its paint box is the
    // unrotated user box.
    appearance: buildAppearance(
      session,
      { ...scope, style },
      { matrix: IDENTITY, userBox, worldBox: userBox }
    ),
    font: resolveFont(session, style),
    fontSize,
    id,
    opacity,
    parentId: scope.parentId,
    text: line.text,
    // A circle warp spreads glyphs by its sweep, which already holds the
    // letter spacing.
    tracking:
      size > 0 && onPath?.kind !== "circle"
        ? roundValue((style.letterSpacing / size) * 1000)
        : 0,
    transform: placeNode(
      applyMatrix(matrix, anchor),
      { x: 0, y: -fontSize * PIVOT_EM },
      { rotation, scaleX: scaleX / meanScale, scaleY: scaleY / meanScale }
    ),
    type: "text",
    visible: !isHidden(style),
    warp: getWarp(onPath, meanScale),
  };
};

// The estimated ink box in the text's user space. A circle run may sit
// anywhere on its circle, so the whole circle stands in for it.
const getUserBox = (
  anchor: { x: number; y: number },
  {
    advance,
    onPath,
    size,
  }: { advance: number; onPath: PathPlacement | null; size: number }
) => {
  if (onPath?.kind === "circle") {
    const { radius } = onPath.warp;

    return {
      maxX: anchor.x + radius,
      maxY: anchor.y + radius * 2,
      minX: anchor.x - radius,
      minY: anchor.y,
    };
  }

  const lift = onPath ? (onPath.bend * size * (ASCENT_EM + DESCENT_EM)) / 2 : 0;

  return {
    maxX: anchor.x + advance / 2,
    maxY: anchor.y + size * DESCENT_EM + Math.max(0, lift),
    minX: anchor.x - advance / 2,
    minY: anchor.y - size * ASCENT_EM + Math.min(0, lift),
  };
};

const getWarp = (onPath: PathPlacement | null, meanScale: number) => {
  if (onPath?.kind === "circle") {
    return {
      ...onPath.warp,
      radius: roundValue(onPath.warp.radius * meanScale),
    };
  }

  return onPath ? { bend: onPath.bend, kind: "arch" } : { kind: "none" };
};

// The host's face when it has one; otherwise a synthesized descriptor that
// still matches by family + weight + style once the font arrives.
const resolveFont = (session: ImportSession, style: SvgStyle) => {
  const requested = getRequestedFont(style);
  const resolved = session.options.resolveFont
    ? session.options.resolveFont(requested)
    : requested;
  const font = resolved ?? requested;

  if (session.addFont(font) && !resolved) {
    session.report.add({ font: requested, kind: "missing-font" });
  }

  return font;
};

const getRequestedFont = (style: SvgStyle): LocalFontDescriptor => {
  const family =
    style.fontFamily.split(",")[0].trim().replace(QUOTES, "").trim() ||
    "sans-serif";
  const weight =
    WEIGHT_KEYWORDS[style.fontWeight] ??
    Math.round(Number(style.fontWeight) / 100) * 100;
  const weightName = WEIGHT_NAMES[weight] ?? "Regular";
  const italic =
    style.fontStyle === "italic" || style.fontStyle.startsWith("oblique");
  const subfamily = italic
    ? `${weightName} Italic`.replace("Regular ", "")
    : weightName;

  return {
    family,
    fullName: `${family} ${subfamily}`,
    postscriptName: `${family}-${subfamily}`.replace(WHITESPACE, ""),
    style: subfamily,
  };
};
