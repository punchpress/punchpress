import { layerColorSchema, type NodeDocument } from "@punchpress/punch-schema";
import { LockIcon, UnlockIcon } from "@/components/icons/layers";
import {
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubPopup,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
} from "@/components/ui/context-menu";
import { useEditor } from "@/editor-react/use-editor";
import { LayerTreeRowParts } from "./layer-tree-row-parts";

export const LayerLock = ({
  node,
  locked,
}: {
  node: NodeDocument;
  locked: boolean;
}) => {
  const editor = useEditor();
  const inherited = locked && !node.locked;
  const label = inherited
    ? "Parent locked"
    : locked
      ? "Unlock layer"
      : "Lock layer";
  const Icon = locked ? LockIcon : UnlockIcon;
  return (
    <LayerTreeRowParts.Action
      pinned={locked}
      title={label}
      aria-label={label}
      disabled={inherited}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => editor.nodes.toggleLock(node.id)}
    >
      <Icon />
    </LayerTreeRowParts.Action>
  );
};

const labelColors = {
  red: "var(--color-red-500)",
  orange: "var(--color-orange-500)",
  yellow: "var(--color-yellow-500)",
  green: "var(--color-green-500)",
  blue: "var(--color-blue-500)",
  purple: "var(--color-purple-500)",
};
const colors = layerColorSchema.options;

export const LayerColorMenu = ({ node }: { node: NodeDocument }) => {
  const editor = useEditor();
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>Color label</ContextMenuSubTrigger>
      <ContextMenuSubPopup>
        <ContextMenuRadioGroup
          value={node.layerColor ?? "none"}
          onValueChange={(value) =>
            editor.nodes.update(node.id, {
              layerColor: colors.find((color) => color === value),
            })
          }
        >
          <ContextMenuRadioItem value="none">None</ContextMenuRadioItem>
          {colors.map((color) => (
            <ContextMenuRadioItem key={color} value={color}>
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: labelColors[color] }}
              />
              {color[0].toUpperCase() + color.slice(1)}
            </ContextMenuRadioItem>
          ))}
        </ContextMenuRadioGroup>
      </ContextMenuSubPopup>
    </ContextMenuSub>
  );
};

export const layerDetails = (node: NodeDocument) => {
  if (node.type === "artboard")
    return `${Math.round(node.width)} × ${Math.round(node.height)}`;
  const mode = "blendMode" in node ? node.blendMode : null;
  return [
    mode && mode !== "normal" ? mode.replaceAll("-", " ") : null,
    node.opacity < 1 ? `${Math.round(node.opacity * 100)}%` : null,
    "effects" in node && node.effects?.length ? "fx" : null,
  ]
    .filter(Boolean)
    .join(" · ");
};
