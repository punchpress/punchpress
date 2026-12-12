import type { NodeDocument } from "@punchpress/punch-schema";
import { getAppearanceTargetNodeIds } from "../../appearance/appearance-commands";
import { getNodeAppearance } from "../../appearance/node-appearance";
import type { Editor } from "../../editor";
import { getShapeCornerRadiusSummary } from "../../nodes/shape/shape-engine";
import { getPropertyDescriptor } from "../../selection/inspection/property-descriptors";
import { getCachedSelectionPropertiesSnapshot } from "../../selection/inspection/selection-properties";
import type { OptionGroup, OptionSpec, OptionState } from "./option-types";

// Selection options show only while a selecting tool is active; other tools
// show their own options instead (tldraw `useRelevantStyles`).
const SELECTING_TOOLS = new Set(["pointer", "node"]);

const SELECTION_OPTION_GROUPS = [
  { id: "layout", label: "Layout", optionIds: ["x", "y", "width", "height"] },
  { id: "shape", label: "Shape", optionIds: ["shape", "cornerRadius"] },
  {
    id: "text",
    label: "Text",
    optionIds: ["font", "fontSize", "tracking", "warp"],
  },
  {
    id: "appearance",
    label: "Appearance",
    optionIds: ["opacity", "fillColor", "fillRule", "background"],
  },
] as const;

export const FILL_COLOR_SPEC: OptionSpec = {
  id: "fillColor",
  kind: "color",
  label: "Fill",
};

// The spec for one selection option id, whatever is selected: hosts render
// it and agents validate the same field against it.
export const getOptionSpec = (optionId: string): OptionSpec | null => {
  if (optionId === FILL_COLOR_SPEC.id) {
    return FILL_COLOR_SPEC;
  }

  return getPropertyDescriptor(optionId)?.spec ?? null;
};

const EMPTY_GROUPS: OptionGroup[] = [];

const groupsCache = new WeakMap<
  object,
  { activeTool: string; groups: OptionGroup[]; snapshot: unknown }
>();

export const getSelectionOptions = (editor: Editor): OptionGroup[] => {
  const activeTool = editor.activeTool;

  if (!SELECTING_TOOLS.has(activeTool) || editor.selectedNodeIds.length === 0) {
    return EMPTY_GROUPS;
  }

  const snapshot = getCachedSelectionPropertiesSnapshot(editor);
  const cached = groupsCache.get(editor);

  if (
    cached &&
    cached.snapshot === snapshot &&
    cached.activeTool === activeTool
  ) {
    return cached.groups;
  }

  const { properties } = snapshot.selectionProperties;
  const groups = SELECTION_OPTION_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    options: group.optionIds
      .map((optionId) => {
        if (optionId === "fillColor") {
          return getFillColorState(editor);
        }

        return getPropertyOptionState(editor, properties[optionId]);
      })
      .filter((option): option is OptionState => option !== null),
  })).filter((group) => group.options.length > 0);

  groupsCache.set(editor, { activeTool, groups, snapshot });
  return groups;
};

// The first fill's color, present only when every target's first fill is solid.
export const getFillColorState = (editor: Editor): OptionState | null => {
  const nodeIds = getAppearanceTargetNodeIds(editor, editor.selectedNodeIds);
  const fills = nodeIds.map((nodeId) => {
    return getNodeAppearance(editor.getNode(nodeId)).fills[0];
  });

  if (
    fills.length === 0 ||
    fills.some((fill) => fill?.paint.kind !== "solid")
  ) {
    return null;
  }

  const colors = fills.map((fill) => {
    return fill.paint.kind === "solid" ? fill.paint.color : null;
  });

  return {
    spec: FILL_COLOR_SPEC,
    value: colors.every((color) => color === colors[0])
      ? { type: "shared", value: colors[0] }
      : { type: "mixed" },
  };
};

const getPropertyOptionState = (
  editor: Editor,
  property: { id: string; isMixed: boolean; value: unknown } | undefined
): OptionState | null => {
  const descriptor = property ? getPropertyDescriptor(property.id) : null;

  if (!(property && descriptor?.spec)) {
    return null;
  }

  const spec =
    property.id === "cornerRadius"
      ? { ...descriptor.spec, max: getCornerRadiusMax(editor) }
      : descriptor.spec;

  return {
    spec,
    value: property.isMixed
      ? { type: "mixed" }
      : {
          type: "shared",
          value: descriptor.toOption
            ? descriptor.toOption(property.value)
            : property.value,
        },
  };
};

// The tightest corner limit across the selected shapes.
const getCornerRadiusMax = (editor: Editor) => {
  const maxes = editor.selectedNodes
    .map((node: NodeDocument) => getShapeCornerRadiusSummary(node)?.max)
    .filter(
      (max: number | undefined): max is number => typeof max === "number"
    );

  return maxes.length > 0 ? Math.min(...maxes) : undefined;
};
