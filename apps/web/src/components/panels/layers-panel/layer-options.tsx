import { layerColorSchema, type NodeDocument } from "@punchpress/punch-schema";
import { SwatchesIcon } from "@/components/icons/color";
import { LockIcon, UnlockIcon } from "@/components/icons/layers";
import { FitIcon } from "@/components/icons/navigation";
import { fitSelectionShortcut } from "@/components/layouts/studio/navigation-commands";
import {
  ContextMenuItem,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubPopup,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
} from "@/components/ui/context-menu";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { LayerGlyph } from "./layer-glyph";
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
      onClick={() => {
        if (!locked && editor.selection.isSelected(node.id))
          editor.nodes.lockLayers(editor.selection.ids);
        else editor.nodes.toggleLock(node.id);
      }}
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

export const LayerMenuOptions = ({ node }: { node: NodeDocument }) => {
  const editor = useEditor();
  const ids = useEditorValue((e) =>
    e.selection.isSelected(node.id) ? e.selection.ids : [node.id]
  );
  const multiple = ids.length > 1;
  const color = useEditorValue((e) =>
    ids.every((id) => e.nodes.get(id)?.layerColor === node.layerColor)
      ? (node.layerColor ?? "none")
      : "mixed"
  );
  return (
    <>
      <ContextMenuItem
        aria-keyshortcuts="Shift+2"
        onClick={() => editor.viewport.navigate("selection", ids)}
      >
        <LayerGlyph icon={FitIcon} strokeWidth={1.7} />
        <span>{multiple ? "Zoom to selection" : "Zoom to layer"}</span>
        <ContextMenuShortcut>{fitSelectionShortcut}</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onClick={() => editor.nodes.lockLayers(ids)}>
        <LayerGlyph icon={LockIcon} strokeWidth={1.7} />
        {multiple ? "Lock selected" : "Lock layer"}
      </ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <LayerGlyph icon={SwatchesIcon} strokeWidth={1.7} />
          Color label
        </ContextMenuSubTrigger>
        <ContextMenuSubPopup>
          <ContextMenuRadioGroup
            value={color}
            onValueChange={(value) =>
              editor.nodes.updateMany(ids, {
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
    </>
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
