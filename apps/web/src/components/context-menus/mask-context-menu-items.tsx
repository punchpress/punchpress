import type { Editor } from "@punchpress/engine";
import { PenIcon } from "@/components/canvas/tool-glyphs";
import { ImageDoneIcon } from "@/components/icons/documents";
import {
  DeleteIcon,
  LinkIcon,
  SwapIcon,
  UnlinkIcon,
} from "@/components/icons/editing";
import { HiddenIcon, MaskIcon, VisibleIcon } from "@/components/icons/layers";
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

// Layer mask, vector mask, and clipping commands. Only the commands that
// apply to the targets render; the block draws nothing when none do.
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
              onClick={() => editor.addMask("selection", target)}
            >
              Reveal Selection
            </ContextMenuItem>
          ) : null}
          <ContextMenuItem onClick={() => editor.addMask("reveal", target)}>
            Reveal All
          </ContextMenuItem>
          <ContextMenuItem onClick={() => editor.addMask("hide", target)}>
            Hide All
          </ContextMenuItem>
          {menu.isImage ? (
            <ContextMenuItem
              onClick={() => editor.addMask("transparency", target)}
            >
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
        <ContextMenuItem onClick={() => editor.applyMask(target)}>
          <LayerGlyph icon={ImageDoneIcon} strokeWidth={1.7} />
          Apply Layer Mask
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem
        onClick={() => editor.setMask({ enabled: !enabled }, target)}
      >
        <LayerGlyph
          icon={enabled ? HiddenIcon : VisibleIcon}
          strokeWidth={1.7}
        />
        {enabled ? "Disable Layer Mask" : "Enable Layer Mask"}
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() => editor.setMask({ linked: !masks.maskLinked }, target)}
      >
        <LayerGlyph
          icon={masks.maskLinked ? UnlinkIcon : LinkIcon}
          strokeWidth={1.7}
        />
        {masks.maskLinked ? "Unlink Layer Mask" : "Link Layer Mask"}
      </ContextMenuItem>
      <ContextMenuItem onClick={() => editor.invertMask(target)}>
        <LayerGlyph icon={SwapIcon} strokeWidth={1.7} />
        Invert Layer Mask
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() => editor.deleteMask(target)}
        variant="destructive"
      >
        <LayerGlyph icon={DeleteIcon} strokeWidth={1.7} />
        Delete Layer Mask
      </ContextMenuItem>
    </>
  );
};

// Current Path follows the engine: the selected paths become the vector
// mask of the other selected layer, so it can apply to a multi-selection.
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
        onClick={() => editor.deleteVectorMask(target)}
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
              onClick={() => editor.addVectorMask("reveal", target)}
            >
              Reveal All
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => editor.addVectorMask("hide", target)}
            >
              Hide All
            </ContextMenuItem>
          </>
        ) : null}
        {menu.canAddFromPath ? (
          <ContextMenuItem onClick={() => editor.addVectorMask("path")}>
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
    <ContextMenuItem onClick={() => editor.toggleClipping(nodeIds)}>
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
    canAddFromPath: editor.canAddVectorMask("path"),
    canRevealSelection: Boolean(
      singleTargetNodeId && editor.canAddMask("selection", singleTargetNodeId)
    ),
    clipping: editor.getClippingAction(targetNodeIds),
    isImage: Boolean(
      singleTargetNodeId && editor.getNode(singleTargetNodeId)?.type === "image"
    ),
    masks: singleTargetNodeId
      ? editor.getLayerMaskState(singleTargetNodeId)
      : null,
  };
};
