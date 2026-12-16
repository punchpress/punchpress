import type { Editor } from "@punchpress/engine";
import { PenIcon } from "@/components/canvas/tool-glyphs";
import { ImageDoneIcon } from "@/components/icons/documents";
import {
  DeleteIcon,
  LinkIcon,
  SwapIcon,
  UnlinkIcon,
} from "@/components/icons/editing";
import {
  LayerOpacityIcon,
  HiddenIcon,
  MaskIcon,
  VisibleIcon,
} from "@/components/icons/layers";
import { TurnDownIcon } from "@/components/icons/navigation";
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubPopup,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import {
  LAYER_SHORTCUTS,
  LayerGlyph,
} from "../panels/layers-panel/layer-glyph";

interface MaskContextMenuItemsProps {
  singleTargetNodeId: string | null;
  targetNodeIds: string[];
}

type MaskMenuState = ReturnType<typeof getMaskMenuState>;

export const MaskContextMenuItems = ({
  singleTargetNodeId,
  targetNodeIds,
}: MaskContextMenuItemsProps) => {
  const menu: MaskMenuState = useEditorValue((editor) =>
    getMaskMenuState(editor, singleTargetNodeId, targetNodeIds)
  );

  if (!(menu.masks || menu.canAddFromPath || menu.clipping)) {
    return null;
  }

  return (
    <>
      <LayerMaskItems menu={menu} nodeId={singleTargetNodeId} />
      <VectorMaskItems menu={menu} nodeId={singleTargetNodeId} />
      {menu.clipping ? (
        <ClippingItem action={menu.clipping} nodeIds={targetNodeIds} />
      ) : null}
      <ContextMenuSeparator />
    </>
  );
};

const LayerMaskItems = ({
  menu,
  nodeId,
}: {
  menu: MaskMenuState;
  nodeId: string | null;
}) => {
  const editor = useEditor();
  const masks = menu.masks;
  const target = nodeId ?? undefined;

  if (!masks) {
    return null;
  }

  if (!masks.mask) {
    return (
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <LayerGlyph icon={MaskIcon} strokeWidth={1.7} />
          Add Layer Mask
        </ContextMenuSubTrigger>
        <ContextMenuSubPopup>
          {menu.canRevealSelection ? (
            <ContextMenuItem
              onClick={() => editor.appearance.masks.add("selection", target)}
            >
              <LayerGlyph icon={MaskIcon} strokeWidth={1.7} />
              Reveal Selection
            </ContextMenuItem>
          ) : null}
          <ContextMenuItem
            onClick={() => editor.appearance.masks.add("reveal", target)}
          >
            <LayerGlyph icon={VisibleIcon} strokeWidth={1.7} />
            Reveal All
          </ContextMenuItem>
          <ContextMenuItem
            onClick={() => editor.appearance.masks.add("hide", target)}
          >
            <LayerGlyph icon={HiddenIcon} strokeWidth={1.7} />
            Hide All
          </ContextMenuItem>
          {menu.isImage ? (
            <ContextMenuItem
              onClick={() =>
                editor.appearance.masks.add("transparency", target)
              }
            >
              <LayerGlyph icon={LayerOpacityIcon} strokeWidth={1.7} />
              From Transparency
            </ContextMenuItem>
          ) : null}
        </ContextMenuSubPopup>
      </ContextMenuSub>
    );
  }

  const enabled = masks.mask === "enabled";

  return (
    <>
      {menu.isImage ? (
        <ContextMenuItem onClick={() => editor.appearance.masks.apply(target)}>
          <LayerGlyph icon={ImageDoneIcon} strokeWidth={1.7} />
          Apply Layer Mask
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem
        onClick={() =>
          editor.appearance.masks.set({ enabled: !enabled }, target)
        }
      >
        <LayerGlyph
          icon={enabled ? HiddenIcon : VisibleIcon}
          strokeWidth={1.7}
        />
        {enabled ? "Disable Layer Mask" : "Enable Layer Mask"}
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() =>
          editor.appearance.masks.set({ linked: !masks.maskLinked }, target)
        }
      >
        <LayerGlyph
          icon={masks.maskLinked ? UnlinkIcon : LinkIcon}
          strokeWidth={1.7}
        />
        {masks.maskLinked ? "Unlink Layer Mask" : "Link Layer Mask"}
      </ContextMenuItem>
      <ContextMenuItem onClick={() => editor.appearance.masks.invert(target)}>
        <LayerGlyph icon={SwapIcon} strokeWidth={1.7} />
        Invert Layer Mask
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() => editor.appearance.masks.delete(target)}
        variant="destructive"
      >
        <LayerGlyph icon={DeleteIcon} strokeWidth={1.7} />
        Delete Layer Mask
      </ContextMenuItem>
    </>
  );
};

const VectorMaskItems = ({
  menu,
  nodeId,
}: {
  menu: MaskMenuState;
  nodeId: string | null;
}) => {
  const editor = useEditor();
  const target = nodeId ?? undefined;
  const canAddEmpty = Boolean(menu.masks && !menu.masks.vectorMask);

  if (menu.masks?.vectorMask) {
    return (
      <ContextMenuItem
        onClick={() => editor.appearance.masks.deleteVector(target)}
        variant="destructive"
      >
        <LayerGlyph icon={DeleteIcon} strokeWidth={1.7} />
        Delete Vector Mask
      </ContextMenuItem>
    );
  }

  if (!(canAddEmpty || menu.canAddFromPath)) {
    return null;
  }

  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <LayerGlyph icon={PenIcon} strokeWidth={1.7} />
        Add Vector Mask
      </ContextMenuSubTrigger>
      <ContextMenuSubPopup>
        {canAddEmpty ? (
          <>
            <ContextMenuItem
              onClick={() =>
                editor.appearance.masks.addVector("reveal", target)
              }
            >
              <LayerGlyph icon={VisibleIcon} strokeWidth={1.7} />
              Reveal All
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => editor.appearance.masks.addVector("hide", target)}
            >
              <LayerGlyph icon={HiddenIcon} strokeWidth={1.7} />
              Hide All
            </ContextMenuItem>
          </>
        ) : null}
        {menu.canAddFromPath ? (
          <ContextMenuItem
            onClick={() => editor.appearance.masks.addVector("path")}
          >
            <LayerGlyph icon={PenIcon} strokeWidth={1.7} />
            Current Path
          </ContextMenuItem>
        ) : null}
      </ContextMenuSubPopup>
    </ContextMenuSub>
  );
};

const ClippingItem = ({
  action,
  nodeIds,
}: {
  action: "create" | "release";
  nodeIds: string[];
}) => {
  const editor = useEditor();

  return (
    <ContextMenuItem
      onClick={() => editor.appearance.masks.toggleClipping(nodeIds)}
    >
      <LayerGlyph icon={TurnDownIcon} strokeWidth={1.7} />
      {action === "create" ? "Create Clipping Mask" : "Release Clipping Mask"}
      <ContextMenuShortcut>{LAYER_SHORTCUTS.clip}</ContextMenuShortcut>
    </ContextMenuItem>
  );
};

const getMaskMenuState = (
  editor: Editor,
  singleTargetNodeId: string | null,
  targetNodeIds: string[]
) => {
  return {
    canAddFromPath: editor.appearance.masks.canAddVector("path"),
    canRevealSelection: Boolean(
      singleTargetNodeId &&
      editor.appearance.masks.canAdd("selection", singleTargetNodeId)
    ),
    clipping: editor.appearance.masks.getClippingAction(targetNodeIds),
    isImage: Boolean(
      singleTargetNodeId &&
      editor.nodes.get(singleTargetNodeId)?.type === "image"
    ),
    masks: singleTargetNodeId
      ? editor.appearance.masks.getLayerState(singleTargetNodeId)
      : null,
  };
};
