import { parseLength } from "./svg-values";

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

type Declarations = Map<string, string>;
type PropertyApplier = (style: SvgStyle, value: string) => void;
type StringStyleKey = {
  [K in keyof SvgStyle]: SvgStyle[K] extends string ? K : never;
}[keyof SvgStyle];
type NumberStyleKey = {
  [K in keyof SvgStyle]: SvgStyle[K] extends number ? K : never;
}[keyof SvgStyle];
type NullableStyleKey = {
  [K in keyof SvgStyle]: SvgStyle[K] extends string | null
    ? null extends SvgStyle[K]
      ? K
      : never
    : never;
}[keyof SvgStyle];

export const parseUnit = (value: string) => {
  const amount = value.endsWith("%")
    ? Number.parseFloat(value) / 100
    : Number.parseFloat(value);

  return Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : null;
};

const keyword =
  (key: StringStyleKey): PropertyApplier =>
  (style, value) => {
    style[key] = value;
  };

const lowercase =
  (key: StringStyleKey): PropertyApplier =>
  (style, value) => {
    style[key] = value.toLowerCase();
  };

const unit =
  (key: NumberStyleKey): PropertyApplier =>
  (style, value) => {
    const amount = parseUnit(value);
    if (amount !== null) {
      style[key] = amount;
    }
  };

const reference =
  (key: NullableStyleKey): PropertyApplier =>
  (style, value) => {
    style[key] = value.toLowerCase() === "none" ? null : value;
  };

const PROPERTY_APPLIERS = new Map<string, PropertyApplier>([
  [
    "font-size",
    (style, value) => {
      const size = parseLength(value, {
        fontSize: style.fontSize,
        percentOf: style.fontSize,
      });
      if (size && size > 0) {
        style.fontSize = size;
      }
    },
  ],
  ["alignment-baseline", lowercase("alignmentBaseline")],
  ["clip-path", reference("clipPath")],
  ["color", keyword("color")],
  ["display", lowercase("display")],
  ["dominant-baseline", lowercase("dominantBaseline")],
  ["fill", keyword("fill")],
  ["fill-opacity", unit("fillOpacity")],
  ["fill-rule", lowercase("fillRule")],
  ["filter", reference("filter")],
  ["font-family", keyword("fontFamily")],
  ["font-style", lowercase("fontStyle")],
  ["font-weight", lowercase("fontWeight")],
  [
    "letter-spacing",
    (style, value) => {
      style.letterSpacing =
        value.toLowerCase() === "normal"
          ? 0
          : (parseLength(value, style) ?? style.letterSpacing);
    },
  ],
  ["mask", reference("mask")],
  ["mix-blend-mode", lowercase("mixBlendMode")],
  ["opacity", unit("opacity")],
  ["stroke", keyword("stroke")],
  ["stroke-linecap", lowercase("strokeLinecap")],
  ["stroke-linejoin", lowercase("strokeLinejoin")],
  [
    "stroke-miterlimit",
    (style, value) => {
      const limit = Number.parseFloat(value);
      if (Number.isFinite(limit)) {
        style.strokeMiterlimit = limit;
      }
    },
  ],
  ["stroke-opacity", unit("strokeOpacity")],
  [
    "stroke-width",
    (style, value) => {
      const width = parseLength(value, style);
      if (width !== null) {
        style.strokeWidth = Math.max(0, width);
      }
    },
  ],
  ["text-anchor", lowercase("textAnchor")],
  ["visibility", lowercase("visibility")],
  ["xml:space", keyword("xmlSpace")],
]);

const createBaseStyle = (parent: SvgStyle): SvgStyle => ({
  ...parent,
  alignmentBaseline: "auto",
  clipPath: null,
  display: "inline",
  filter: null,
  mask: null,
  mixBlendMode: "normal",
  opacity: 1,
});

const parseInlineStyle = (inlineStyle: string, target: Map<string, string>) => {
  for (const entry of inlineStyle.split(";")) {
    const separator = entry.indexOf(":");
    if (separator <= 0) {
      continue;
    }

    const key = entry.slice(0, separator).trim().toLowerCase();
    const rawValue = entry
      .slice(separator + 1)
      .replace("!important", "")
      .trim();
    target.set(key, rawValue);
  }
};

export const resolveStyle = (element: Element, parent: SvgStyle): SvgStyle => {
  const style = createBaseStyle(parent);
  const inlineStyleAttr = element.getAttribute("style");

  if (inlineStyleAttr) {
    const merged = new Map<string, string>();
    const attributes = element.attributes;

    if (attributes) {
      for (let index = 0; index < attributes.length; index += 1) {
        const attr = attributes[index];
        if (PROPERTY_APPLIERS.has(attr.name)) {
          const trimmed = attr.value.trim();
          if (trimmed) {
            merged.set(attr.name, trimmed);
          }
        }
      }
    }

    parseInlineStyle(inlineStyleAttr, merged);

    const fontSize = merged.get("font-size");
    if (fontSize && fontSize.toLowerCase() !== "inherit") {
      PROPERTY_APPLIERS.get("font-size")?.(style, fontSize);
    }

    for (const [key, value] of merged) {
      if (key === "font-size" || !value || value.toLowerCase() === "inherit") {
        continue;
      }

      PROPERTY_APPLIERS.get(key)?.(style, value);
    }

    return style;
  }

  let deferredLetterSpacing: string | null = null;
  let deferredStrokeWidth: string | null = null;
  const attributes = element.attributes;

  if (attributes) {
    for (let index = 0; index < attributes.length; index += 1) {
      const attr = attributes[index];
      const applier = PROPERTY_APPLIERS.get(attr.name);

      if (!applier) {
        continue;
      }

      const trimmed = attr.value.trim();
      if (!trimmed || trimmed.toLowerCase() === "inherit") {
        continue;
      }

      if (attr.name === "letter-spacing") {
        deferredLetterSpacing = trimmed;
      } else if (attr.name === "stroke-width") {
        deferredStrokeWidth = trimmed;
      } else {
        applier(style, trimmed);
      }
    }
  }

  if (deferredLetterSpacing !== null) {
    PROPERTY_APPLIERS.get("letter-spacing")?.(style, deferredLetterSpacing);
  }
  if (deferredStrokeWidth !== null) {
    PROPERTY_APPLIERS.get("stroke-width")?.(style, deferredStrokeWidth);
  }

  return style;
};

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

  const inlineStyle = element.getAttribute("style");
  if (inlineStyle) {
    parseInlineStyle(inlineStyle, declarations);
  }

  return declarations;
};
