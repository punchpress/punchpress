// Labels match the Studio panel so both read the same schema.
export const SHAPE_KIND_VALUES = [
  { label: "Poly", value: "polygon" },
  { label: "Oval", value: "ellipse" },
  { label: "Star", value: "star" },
] as const;

export const WARP_KIND_VALUES = [
  { label: "None", value: "none" },
  { label: "Arch", value: "arch" },
  { label: "Wave", value: "wave" },
  { label: "Circle", value: "circle" },
  { label: "Slant", value: "slant" },
] as const;

export const FILL_RULE_VALUES = [
  { label: "Nonzero", value: "nonzero" },
  { label: "Even-odd", value: "evenodd" },
] as const;
