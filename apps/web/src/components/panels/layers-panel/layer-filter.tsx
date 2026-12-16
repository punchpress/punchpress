import type { Editor } from "@punchpress/engine";
import type { NodeDocument } from "@punchpress/punch-schema";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuGroup,
  MenuGroupLabel,
  MenuCheckboxItem,
  MenuItem,
  MenuSeparator,
} from "@/components/ui/menu";

const types = {
  text: "Text",
  image: "Image",
  shape: "Shape",
  vector: "Vector",
  path: "Path",
  group: "Group",
  artboard: "Artboard",
  empty: "Empty",
};
const properties = {
  visible: "Visible",
  hidden: "Hidden",
  locked: "Locked",
  unlocked: "Unlocked",
  effects: "Has effects",
  mask: "Has mask",
};
export type LayerQuery = { text: string; filters: string[] };
export const matchesLayer = (
  editor: Editor,
  node: NodeDocument,
  { text, filters }: LayerQuery
) => {
  const { id } = node;
  if (
    filters.some((key) => Object.hasOwn(types, key)) &&
    !filters.includes(node.type)
  )
    return false;
  const visible = editor.nodes.isEffectivelyVisible(id);
  const locked = editor.nodes.isLocked(id);
  const mask =
    ("mask" in node && node.mask) || ("vectorMask" in node && node.vectorMask);
  const effects = "effects" in node && node.effects?.length;
  if (
    (filters.includes("visible") && !visible) ||
    (filters.includes("hidden") && visible) ||
    (filters.includes("locked") && !locked) ||
    (filters.includes("unlocked") && locked) ||
    (filters.includes("mask") && !mask) ||
    (filters.includes("effects") && !effects)
  )
    return false;
  if (!text) return true;
  return [
    editor.nodes.getLayerRow(id)?.label,
    node.type,
    node.layerColor,
    locked ? "locked" : "",
    visible ? "" : "hidden",
  ]
    .join(" ")
    .toLowerCase()
    .includes(text);
};

const opposite: Record<string, string> = {
  visible: "hidden",
  hidden: "visible",
  locked: "unlocked",
  unlocked: "locked",
};
export const LayerFilter = ({
  filters,
  onChange,
}: {
  filters: string[];
  onChange: (filters: string[]) => void;
}) => {
  const items = (labels: Record<string, string>) =>
    Object.entries(labels).map(([key, label]) => (
      <MenuCheckboxItem
        key={key}
        checked={filters.includes(key)}
        closeOnClick={false}
        onCheckedChange={(checked) =>
          onChange(
            checked
              ? [...filters.filter((value) => value !== opposite[key]), key]
              : filters.filter((value) => value !== key)
          )
        }
      >
        {label}
      </MenuCheckboxItem>
    ));
  return (
    <Menu modal={false}>
      <MenuTrigger
        render={
          <Button size="field" variant="ghost" aria-label="Layer filters" />
        }
      >
        Filters{filters.length ? ` (${filters.length})` : ""}
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuGroup>
          <MenuGroupLabel>Layer type</MenuGroupLabel>
          {items(types)}
        </MenuGroup>
        <MenuSeparator />
        <MenuGroup>
          <MenuGroupLabel>Properties</MenuGroupLabel>
          {items(properties)}
        </MenuGroup>
        <MenuSeparator />
        <MenuItem disabled={!filters.length} onClick={() => onChange([])}>
          Clear filters
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
};
