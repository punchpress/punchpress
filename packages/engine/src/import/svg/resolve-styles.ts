import { parseLength } from "./svg-values";

// The computed SVG style an importer reads. Inherited properties flow from
// the parent; the rest reset per element.
export interface SvgStyle {
  alignmentBaseline: string;
  clipPath: string | null;
  color: string;
  display: string;
  dominantBaseline: string;
  fill: string;
  fillOpacity: number;
  fillRule: string;
  filter: string | null;
  fontFamily: string;
  fontSize: number;
  fontStyle: string;
  fontWeight: string;
  letterSpacing: number;
  mask: string | null;
  mixBlendMode: string;
  opacity: number;
  stroke: string;
  strokeLinecap: string;
  strokeLinejoin: string;
  strokeMiterlimit: number;
  strokeOpacity: number;
  strokeWidth: number;
  textAnchor: string;
  visibility: string;
  xmlSpace: string;
}

export const ROOT_STYLE: SvgStyle = {
  alignmentBaseline: "auto",
  clipPath: null,
  color: "#000000",
  display: "inline",
  dominantBaseline: "auto",
  fill: "#000000",
  fillOpacity: 1,
  fillRule: "nonzero",
  filter: null,
  fontFamily: "sans-serif",
  fontSize: 16,
  fontStyle: "normal",
  fontWeight: "400",
  letterSpacing: 0,
  mask: null,
  mixBlendMode: "normal",
  opacity: 1,
  stroke: "none",
  strokeLinecap: "butt",
  strokeLinejoin: "miter",
  strokeMiterlimit: 4,
  strokeOpacity: 1,
  strokeWidth: 1,
  textAnchor: "start",
  visibility: "visible",
  xmlSpace: "default",
};

const RESET_PROPERTIES = {
  alignmentBaseline: "auto",
  clipPath: null,
  display: "inline",
  filter: null,
  mask: null,
  mixBlendMode: "normal",
  opacity: 1,
} satisfies Partial<SvgStyle>;

type Declarations = Map<string, string>;
type Resolver = (value: string, style: SvgStyle) => Partial<SvgStyle>;

// `0.5` or `50%`, clamped to 0..1.
export const parseUnit = (value: string) => {
  const amount = value.endsWith("%")
    ? Number.parseFloat(value) / 100
    : Number.parseFloat(value);

  return Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : null;
};

const keyword =
  (key: keyof SvgStyle): Resolver =>
  (value) => ({ [key]: value });

// CSS keywords match case-insensitively.
const lowercase =
  (key: keyof SvgStyle): Resolver =>
  (value) => ({ [key]: value.toLowerCase() });

const unit =
  (key: keyof SvgStyle): Resolver =>
  (value) => {
    const amount = parseUnit(value);
    return amount === null ? {} : { [key]: amount };
  };

const reference =
  (key: keyof SvgStyle): Resolver =>
  (value) => ({ [key]: value === "none" ? null : value });

// Order matters: font-size resolves before lengths that use `em`.
const PROPERTIES: [string, Resolver][] = [
  [
    "font-size",
    (value, style) => {
      const size = parseLength(value, {
        fontSize: style.fontSize,
        percentOf: style.fontSize,
      });
      return size && size > 0 ? { fontSize: size } : {};
    },
  ],
  ["alignment-baseline", lowercase("alignmentBaseline")],
  ["clip-path", reference("clipPath")],
  ["color", keyword("color")],
  ["display", lowercase("display")],
  ["dominant-baseline", lowercase("dominantBaseline")],
  ["fill", keyword("fill")],
  ["fill-opacity", unit("fillOpacity")],
  ["fill-rule", keyword("fillRule")],
  ["filter", reference("filter")],
  ["font-family", keyword("fontFamily")],
  ["font-style", lowercase("fontStyle")],
  ["font-weight", lowercase("fontWeight")],
  [
    "letter-spacing",
    (value, style) => ({
      letterSpacing:
        value === "normal"
          ? 0
          : (parseLength(value, style) ?? style.letterSpacing),
    }),
  ],
  ["mask", reference("mask")],
  ["mix-blend-mode", keyword("mixBlendMode")],
  ["opacity", unit("opacity")],
  ["stroke", keyword("stroke")],
  ["stroke-linecap", keyword("strokeLinecap")],
  ["stroke-linejoin", keyword("strokeLinejoin")],
  [
    "stroke-miterlimit",
    (value) => {
      const limit = Number.parseFloat(value);
      return Number.isFinite(limit) ? { strokeMiterlimit: limit } : {};
    },
  ],
  ["stroke-opacity", unit("strokeOpacity")],
  [
    "stroke-width",
    (value, style) => {
      const width = parseLength(value, style);
      return width === null ? {} : { strokeWidth: Math.max(0, width) };
    },
  ],
  ["text-anchor", lowercase("textAnchor")],
  ["visibility", lowercase("visibility")],
  ["xml:space", keyword("xmlSpace")],
];

const PROPERTY_NAMES = PROPERTIES.map(([name]) => name);

// Presentation attributes, then the inline `style` attribute on top.
// Stylesheets (`<style>`) are not applied; the importer reports them.
export const resolveStyle = (element: Element, parent: SvgStyle): SvgStyle => {
  const declarations = readDeclarations(element, PROPERTY_NAMES);
  let style: SvgStyle = { ...parent, ...RESET_PROPERTIES };

  for (const [name, resolve] of PROPERTIES) {
    const value = declarations.get(name);

    if (value && value !== "inherit") {
      style = { ...style, ...resolve(value, style) };
    }
  }

  return style;
};

// Presentation attributes named in `names`, then every inline `style`
// declaration on top.
export const readDeclarations = (
  element: Element,
  names: readonly string[]
): Declarations => {
  const declarations: Declarations = new Map();

  for (const name of names) {
    const value = element.getAttribute(name);

    if (value) {
      declarations.set(name, value.trim());
    }
  }

  for (const entry of (element.getAttribute("style") ?? "").split(";")) {
    const separator = entry.indexOf(":");

    if (separator > 0) {
      declarations.set(
        entry.slice(0, separator).trim().toLowerCase(),
        entry
          .slice(separator + 1)
          .replace("!important", "")
          .trim()
      );
    }
  }

  return declarations;
};
