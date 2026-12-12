import {
  type AppearanceDocument,
  appearanceSchema,
  type NodeDocument,
  type ShapeKindDocument,
} from "@punchpress/punch-schema";
import { areAppearancesEqual } from "../../appearance/appearance-layers";
import { getNodeAppearance } from "../../appearance/node-appearance";
import { fillRuleStyleDescriptor } from "../../appearance/styles/style-descriptors";
import type { OptionSpec } from "../../document/options/option-types";
import {
  SHAPE_KIND_VALUES,
  WARP_KIND_VALUES,
} from "../../document/options/option-values";
import { getImageNodeBounds } from "../../nodes/image/image-capabilities";
import {
  areCornerRadiiEquivalent,
  clampCornerRadius,
} from "../../nodes/primitives/corner-radius";
import { getScaledImageNodeUpdate } from "../../nodes/primitives/group-resize";
import {
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldPoint,
} from "../../nodes/primitives/rotation";
import { getShapeCornerRadiusSummary } from "../../nodes/shape/shape-engine";
import { getDefaultWarp, getNodeX, getNodeY } from "../../nodes/text/model";
import { TEXT_TRACKING_RANGE } from "../../nodes/text/tracking";

export interface PropertyDescriptor {
  // Maps an option value to the stored value for one node (warp kind → warp).
  fromOption?: (value: unknown, node: NodeDocument) => unknown;
  getValue: (node: NodeDocument) => unknown;
  id: string;
  isEqual?: (left: unknown, right: unknown) => boolean;
  scopes: string[];
  setValue: (node: NodeDocument, value: unknown) => Record<string, unknown>;
  // The host-facing option schema; descriptors without one stay internal.
  spec?: OptionSpec;
  toOption?: (value: unknown) => unknown;
}

type PropertyDescriptorInput = Omit<PropertyDescriptor, "scopes"> & {
  scopes?: string[];
};

const createPropertyDescriptor = ({
  fromOption,
  id,
  scopes = ["single"],
  getValue,
  setValue,
  isEqual = Object.is,
  spec,
  toOption,
}: PropertyDescriptorInput): PropertyDescriptor => ({
  fromOption,
  getValue,
  id,
  isEqual,
  scopes,
  setValue,
  spec,
  toOption,
});

const pxNumber = (id: string, label: string, min?: number, max?: number) => {
  return { id, kind: "number", label, max, min, step: 1, unit: "px" } as const;
};

// Read-only through selection properties: stacks change through the
// appearance commands. Multi-selection shares a stack only when every stack is
// equal apart from layer ids; otherwise the property reads as mixed.
const appearanceDescriptor = createPropertyDescriptor({
  getValue: (node) => getNodeAppearance(node),
  id: "appearance",
  isEqual: (left, right) =>
    areAppearancesEqual(
      left as AppearanceDocument,
      right as AppearanceDocument
    ),
  scopes: ["single", "multi"],
  // Generic writes must still produce a valid stack; invalid input is a no-op.
  setValue: (_node, value) => {
    const result = appearanceSchema.safeParse(value);

    return result.success ? { appearance: result.data } : {};
  },
});

const opacityDescriptor = createPropertyDescriptor({
  spec: {
    id: "opacity",
    kind: "range",
    label: "Opacity",
    max: 1,
    min: 0,
    step: 0.01,
    unit: "percent",
  },
  getValue: (node) => (typeof node.opacity === "number" ? node.opacity : 1),
  id: "opacity",
  scopes: ["single", "multi"],
  setValue: (_node, value) => ({
    opacity:
      typeof value === "number" && Number.isFinite(value)
        ? Math.min(1, Math.max(0, value))
        : 1,
  }),
});

const backgroundDescriptor = createPropertyDescriptor({
  spec: {
    allowNone: true,
    id: "background",
    kind: "color",
    label: "Background",
  },
  getValue: (node) => (node.type === "artboard" ? node.background : null),
  id: "background",
  scopes: ["single", "multi"],
  setValue: (_node, value) => ({ background: value }),
});

const fontDescriptor = createPropertyDescriptor({
  spec: { id: "font", kind: "font", label: "Font" },
  getValue: (node) => (node.type === "text" ? node.font : undefined),
  id: "font",
  isEqual: (left, right) => JSON.stringify(left) === JSON.stringify(right),
  setValue: (_node, value) => ({ font: value }),
});

const fontSizeDescriptor = createPropertyDescriptor({
  spec: pxNumber("fontSize", "Size", 1, 2000),
  getValue: (node) => (node.type === "text" ? node.fontSize : undefined),
  id: "fontSize",
  setValue: (_node, value) => ({ fontSize: value }),
});

const setImageDimensionFromCenter = (
  node: NodeDocument,
  propertyId: "height" | "width",
  rawValue: unknown
) => {
  const value = Number(rawValue);
  if (node?.type !== "image") {
    return { [propertyId]: value };
  }

  const bounds = getImageNodeBounds(node);
  const pinnedWorldPoint = getNodeWorldPoint(node, bounds, {
    x: bounds.width / 2,
    y: bounds.height / 2,
  });
  const nodeUpdate = getScaledImageNodeUpdate(
    node,
    propertyId === "width" ? value / node.width : 1,
    propertyId === "height" ? value / node.height : 1
  );
  const nextNode = { ...node, ...nodeUpdate };
  const nextBounds = getImageNodeBounds(nextNode);
  const transform = getNodeTransformForPinnedWorldPoint(
    nextNode,
    nextBounds,
    { x: nextBounds.width / 2, y: nextBounds.height / 2 },
    pinnedWorldPoint
  );

  return { ...nodeUpdate, transform };
};

const heightDescriptor = createPropertyDescriptor({
  spec: pxNumber("height", "H", 1),
  getValue: (node) => ("height" in node ? node.height : undefined),
  id: "height",
  setValue: (node, value) => setImageDimensionFromCenter(node, "height", value),
});

const cornerRadiusDescriptor = createPropertyDescriptor({
  spec: pxNumber("cornerRadius", "Corners", 0),
  getValue: (node) =>
    clampCornerRadius(node.type === "shape" ? (node.cornerRadius ?? 0) : 0),
  id: "cornerRadius",
  isEqual: (left, right) =>
    areCornerRadiiEquivalent(Number(left), Number(right)),
  setValue: (_node, value) => ({
    cornerRadii: undefined,
    cornerRadius: clampCornerRadius(Number(value)),
  }),
});

const shapeDescriptor = createPropertyDescriptor({
  spec: { id: "shape", kind: "enum", label: "Type", values: SHAPE_KIND_VALUES },
  getValue: (node) => (node.type === "shape" ? node.shape : undefined),
  id: "shape",
  setValue: (node, value) => {
    const patch = {
      cornerRadii: undefined,
      shape: value as ShapeKindDocument,
    };
    if (node.type !== "shape") {
      return patch;
    }

    const cornerSummary = getShapeCornerRadiusSummary({ ...node, ...patch });
    if (!cornerSummary) {
      return patch;
    }

    return {
      ...patch,
      cornerRadius: clampCornerRadius(
        node.cornerRadius ?? 0,
        0,
        cornerSummary.max
      ),
    };
  },
});

const textDescriptor = createPropertyDescriptor({
  getValue: (node) => (node.type === "text" ? node.text : undefined),
  id: "text",
  setValue: (_node, value) => ({ text: value }),
});

const trackingDescriptor = createPropertyDescriptor({
  spec: {
    id: "tracking",
    kind: "number",
    label: "Tracking",
    max: TEXT_TRACKING_RANGE.max,
    min: TEXT_TRACKING_RANGE.min,
    step: 1,
  },
  getValue: (node) => (node.type === "text" ? node.tracking : undefined),
  id: "tracking",
  setValue: (_node, value) => ({ tracking: value }),
});

const warpDescriptor = createPropertyDescriptor({
  fromOption: (kind, node) => getDefaultWarp(String(kind), node),
  spec: { id: "warp", kind: "enum", label: "Warp", values: WARP_KIND_VALUES },
  toOption: (warp) => (warp as { kind?: string } | null)?.kind ?? "none",
  getValue: (node) => (node.type === "text" ? node.warp : undefined),
  id: "warp",
  isEqual: (left, right) => JSON.stringify(left) === JSON.stringify(right),
  setValue: (_node, value) => ({ warp: value }),
});

const widthDescriptor = createPropertyDescriptor({
  spec: pxNumber("width", "W", 1),
  getValue: (node) => ("width" in node ? node.width : undefined),
  id: "width",
  setValue: (node, value) => setImageDimensionFromCenter(node, "width", value),
});

const xDescriptor = createPropertyDescriptor({
  spec: pxNumber("x", "X"),
  getValue: (node) => ("transform" in node ? getNodeX(node) : undefined),
  id: "x",
  setValue: (_node, value) => ({ transform: { x: value } }),
});

const yDescriptor = createPropertyDescriptor({
  spec: pxNumber("y", "Y"),
  getValue: (node) => ("transform" in node ? getNodeY(node) : undefined),
  id: "y",
  setValue: (_node, value) => ({ transform: { y: value } }),
});

const PROPERTY_DESCRIPTORS: Record<string, PropertyDescriptor> = {
  appearance: appearanceDescriptor,
  background: backgroundDescriptor,
  cornerRadius: cornerRadiusDescriptor,
  fillRule: fillRuleStyleDescriptor,
  font: fontDescriptor,
  fontSize: fontSizeDescriptor,
  height: heightDescriptor,
  opacity: opacityDescriptor,
  shape: shapeDescriptor,
  text: textDescriptor,
  tracking: trackingDescriptor,
  warp: warpDescriptor,
  width: widthDescriptor,
  x: xDescriptor,
  y: yDescriptor,
};

export const getPropertyDescriptor = (
  propertyId: string
): PropertyDescriptor | null => {
  return PROPERTY_DESCRIPTORS[propertyId] || null;
};
