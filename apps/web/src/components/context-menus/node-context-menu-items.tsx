import { ImagesIcon } from "@/components/icons/documents";
import { DeleteIcon, DuplicateIcon } from "@/components/icons/editing";
import {
  BackIcon,
  LayersIcon,
  FrontIcon,
  HiddenIcon,
  VisibleIcon,
} from "@/components/icons/layers";
import { ArrowDownIcon, GridIcon } from "@/components/icons/navigation";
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
  options?: React.ReactNode;
  nodeId: string;
  onStartRenaming?: (() => void) | null;
}

export const NodeContextMenuItems = ({
  nodeId,
  options,
  onStartRenaming = null,
}: NodeContextMenuItemsProps) => {
  return (
    <ContextMenuPopup>
      <NodeContextMenuContent
        options={options}
        nodeId={nodeId}
        onStartRenaming={onStartRenaming}
      />
    </ContextMenuPopup>
  );
};

const NodeContextMenuContent = ({
  nodeId,
  options,
  onStartRenaming,
}: NodeContextMenuItemsProps) => {
  const editor = useEditor();
  const contextMenuState = useEditorValue((nextEditor, state) => {
    return getNodeContextMenuState({
      editor: nextEditor,
      isSelected: nextEditor.selection.isSelected(nodeId),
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

      <ContextMenuItem onClick={() => editor.nodes.duplicate(nodeId)}>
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
      {options}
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
      {(
        [
          [
            "merge",
            contextMenuState.targetNodeIds.length > 1
              ? "Merge Layers"
              : "Merge Down",
            "⌘E",
            ArrowDownIcon,
          ],
          ["merge-visible", "Merge Visible", "⇧⌘E", LayersIcon],
          ["stamp-visible", "Stamp Visible", "⌥⇧⌘E", ImagesIcon],
          ["copy-merged", "Copy Merged", "⇧⌘C", DuplicateIcon],
          ["rasterize", "Rasterize", "", GridIcon],
        ] as const
      ).map(([action, label, shortcut, icon]) =>
        editor.nodes.canComposite(action, contextMenuState.targetNodeIds) ? (
          <ContextMenuItem
            key={action}
            onClick={() =>
              editor.nodes.composite(action, contextMenuState.targetNodeIds)
            }
          >
            <LayerGlyph icon={icon} strokeWidth={1.7} />
            {label}
            <ContextMenuShortcut>{shortcut}</ContextMenuShortcut>
          </ContextMenuItem>
        ) : null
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
        onClick={() => editor.nodes.bringToFront(nodeId)}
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
        onClick={() => editor.nodes.sendToBack(nodeId)}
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
        onClick={() => editor.nodes.delete(nodeId)}
        variant="destructive"
      >
        <LayerGlyph icon={DeleteIcon} strokeWidth={1.7} />
        Delete
      </ContextMenuItem>
    </>
  );
};
