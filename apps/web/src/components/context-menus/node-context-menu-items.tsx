import { DeleteIcon, DuplicateIcon } from "@/components/icons/editing";
import {
  BackIcon,
  FrontIcon,
  HiddenIcon,
  VisibleIcon,
} from "@/components/icons/layers";
import {
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import {
  LAYER_SHORTCUTS,
  LayerGlyph,
} from "../panels/layers-panel/layer-glyph";
import { FrameExportContextMenuItems } from "./frame-export-context-menu-items";
import { MaskContextMenuItems } from "./mask-context-menu-items";
import {
  CompoundNodeContextMenuItems,
  FlipNodeContextMenuItems,
  GroupNodeContextMenuItems,
} from "./node-context-menu-sections";
import {
  applyNodeContextVisibility,
  getNodeContextMenuState,
} from "./node-context-menu-state";

interface NodeContextMenuItemsProps {
  nodeId: string;
  onStartRenaming?: (() => void) | null;
}

// The popup portal mounts its children only while the menu is open, so the
// menu's store subscription and eligibility checks run only for an open menu.
export const NodeContextMenuItems = ({
  nodeId,
  onStartRenaming = null,
}: NodeContextMenuItemsProps) => {
  return (
    <ContextMenuPopup>
      <NodeContextMenuContent
        nodeId={nodeId}
        onStartRenaming={onStartRenaming}
      />
    </ContextMenuPopup>
  );
};

const NodeContextMenuContent = ({
  nodeId,
  onStartRenaming,
}: NodeContextMenuItemsProps) => {
  const editor = useEditor();
  const contextMenuState = useEditorValue((nextEditor, state) => {
    return getNodeContextMenuState({
      editor: nextEditor,
      isSelected: nextEditor.isSelected(nodeId),
      nodeId,
      selectedNodeIds: state.selectedNodeIds,
    });
  });

  return (
    <>
      <GroupNodeContextMenuItems
        canGroupSelection={contextMenuState.canGroupSelection}
        canUngroup={contextMenuState.canUngroup}
        onStartRenaming={onStartRenaming}
        singleTargetNodeId={contextMenuState.singleTargetNodeId}
      />

      <ContextMenuItem onClick={() => editor.duplicate(nodeId)}>
        <LayerGlyph icon={DuplicateIcon} strokeWidth={1.7} />
        Duplicate
        <ContextMenuShortcut>{LAYER_SHORTCUTS.duplicate}</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() =>
          applyNodeContextVisibility(
            editor,
            contextMenuState.targetNodeIds,
            contextMenuState.nextVisibility
          )
        }
      >
        <LayerGlyph
          icon={contextMenuState.nextVisibility ? VisibleIcon : HiddenIcon}
          strokeWidth={1.7}
        />
        {contextMenuState.visibilityLabel}
      </ContextMenuItem>
      <FlipNodeContextMenuItems
        canFlip={contextMenuState.canFlip}
        targetNodeIds={contextMenuState.targetNodeIds}
      />
      <CompoundNodeContextMenuItems
        canConvertShapeToPath={contextMenuState.canConvertShapeToPath}
        canJoinCurves={contextMenuState.canJoinCurves}
        canMakeCompoundPath={contextMenuState.canMakeCompoundPath}
        canMergeCurves={contextMenuState.canMergeCurves}
        canReleaseCompoundPath={contextMenuState.canReleaseCompoundPath}
        canSeparateCurves={contextMenuState.canSeparateCurves}
        compoundOperationTarget={contextMenuState.compoundOperationTarget}
        singleTargetNodeId={contextMenuState.singleTargetNodeId}
        targetNodeIds={contextMenuState.targetNodeIds}
      />
      {contextMenuState.canConvertShapeToPath ||
      contextMenuState.canJoinCurves ||
      contextMenuState.canMakeCompoundPath ||
      contextMenuState.canMergeCurves ||
      contextMenuState.canReleaseCompoundPath ||
      contextMenuState.canSeparateCurves ||
      contextMenuState.compoundOperationTarget ? null : (
        <ContextMenuSeparator />
      )}
      <MaskContextMenuItems
        singleTargetNodeId={contextMenuState.singleTargetNodeId}
        targetNodeIds={contextMenuState.targetNodeIds}
      />
      <ContextMenuItem
        disabled={
          !contextMenuState.isMultiTarget &&
          Boolean(contextMenuState.singleTargetLayer?.isFrontmost)
        }
        onClick={() => editor.bringToFront(nodeId)}
      >
        <LayerGlyph icon={FrontIcon} strokeWidth={1.7} />
        Bring to front
        <ContextMenuShortcut>
          {LAYER_SHORTCUTS.bringToFront}
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        disabled={
          !contextMenuState.isMultiTarget &&
          Boolean(contextMenuState.singleTargetLayer?.isBackmost)
        }
        onClick={() => editor.sendToBack(nodeId)}
      >
        <LayerGlyph icon={BackIcon} strokeWidth={1.7} />
        Send to back
        <ContextMenuShortcut>{LAYER_SHORTCUTS.sendToBack}</ContextMenuShortcut>
      </ContextMenuItem>
      <FrameExportContextMenuItems
        targetNodeIds={contextMenuState.targetNodeIds}
      />
      <ContextMenuSeparator />
      <ContextMenuItem
        onClick={() => editor.deleteNode(nodeId)}
        variant="destructive"
      >
        <LayerGlyph icon={DeleteIcon} strokeWidth={1.7} />
        Delete
      </ContextMenuItem>
    </>
  );
};
