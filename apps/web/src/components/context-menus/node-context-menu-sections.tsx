import { EditIcon } from "@/components/icons/editing";
import {
  FlipHorizontalIcon,
  FlipVerticalIcon,
  GroupIcon,
  UngroupIcon,
} from "@/components/icons/layers";
import { ShapesIcon } from "@/components/icons/paths";
import {
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubPopup,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import {
  BOOLEAN_VECTOR_COMPOUND_OPERATIONS,
  isBooleanVectorCompoundOperation,
} from "@/lib/vector-compound-operation";
import { useEditor } from "../../editor-react/use-editor";
import { useMergeCurves } from "../editor/merge-curves-confirmation";
import {
  LAYER_SHORTCUTS,
  LayerGlyph,
} from "../panels/layers-panel/layer-glyph";

export const GroupNodeContextMenuItems = ({
  canGroupSelection,
  canUngroup,
  onStartRenaming,
  singleTargetNodeId,
}: {
  canGroupSelection: boolean;
  canUngroup: boolean;
  onStartRenaming?: (() => void) | null;
  singleTargetNodeId: string | null;
}) => {
  const editor = useEditor();

  if (!(
    canGroupSelection ||
    canUngroup ||
    (onStartRenaming && singleTargetNodeId)
  )) {
    return null;
  }

  return (
    <>
      {canGroupSelection && (
        <ContextMenuItem onClick={() => editor.nodes.group()}>
          <LayerGlyph icon={GroupIcon} strokeWidth={1.7} />
          Group selection
          <ContextMenuShortcut>{LAYER_SHORTCUTS.group}</ContextMenuShortcut>
        </ContextMenuItem>
      )}
      {singleTargetNodeId && onStartRenaming ? (
        <ContextMenuItem onClick={onStartRenaming}>
          <LayerGlyph icon={EditIcon} strokeWidth={1.7} />
          {canUngroup ? "Rename group…" : "Rename layer…"}
        </ContextMenuItem>
      ) : null}
      {canUngroup && singleTargetNodeId ? (
        <ContextMenuItem
          onClick={() => editor.nodes.ungroup(singleTargetNodeId)}
        >
          <LayerGlyph icon={UngroupIcon} strokeWidth={1.7} />
          Ungroup
          <ContextMenuShortcut>{LAYER_SHORTCUTS.ungroup}</ContextMenuShortcut>
        </ContextMenuItem>
      ) : null}
      <ContextMenuSeparator />
    </>
  );
};

export const CompoundNodeContextMenuItems = ({
  canConvertShapeToPath,
  canJoinCurves,
  canMakeCompoundPath,
  canMergeCurves,
  canReleaseCompoundPath,
  canSeparateCurves,
  compoundOperationTarget,
  singleTargetNodeId,
  targetNodeIds,
}: {
  canConvertShapeToPath: boolean;
  canJoinCurves: boolean;
  canMakeCompoundPath: boolean;
  canMergeCurves: boolean;
  canReleaseCompoundPath: boolean;
  canSeparateCurves: boolean;
  compoundOperationTarget: { nodeId: string; pathComposition?: string } | null;
  singleTargetNodeId: string | null;
  targetNodeIds: string[];
}) => {
  const editor = useEditor();
  const mergeCurves = useMergeCurves();

  if (!(
    canConvertShapeToPath ||
    canJoinCurves ||
    canMakeCompoundPath ||
    canMergeCurves ||
    canReleaseCompoundPath ||
    canSeparateCurves ||
    compoundOperationTarget
  )) {
    return null;
  }

  const currentOperation =
    compoundOperationTarget &&
    isBooleanVectorCompoundOperation(compoundOperationTarget.pathComposition)
      ? compoundOperationTarget.pathComposition
      : undefined;

  return (
    <>
      <ContextMenuSeparator />
      {canConvertShapeToPath && singleTargetNodeId ? (
        <ContextMenuItem
          onClick={() => editor.document.paths.convertShape(singleTargetNodeId)}
        >
          <LayerGlyph icon={ShapesIcon} strokeWidth={1.7} />
          Convert to path
        </ContextMenuItem>
      ) : null}
      {canReleaseCompoundPath ? (
        <ContextMenuItem
          onClick={() => editor.document.paths.releaseCompound(targetNodeIds)}
        >
          <LayerGlyph icon={UngroupIcon} strokeWidth={1.7} />
          Release Compound Path
        </ContextMenuItem>
      ) : null}
      {canMergeCurves ? (
        <ContextMenuItem onClick={() => mergeCurves(targetNodeIds)}>
          <LayerGlyph icon={ShapesIcon} strokeWidth={1.7} />
          Merge Curves
        </ContextMenuItem>
      ) : null}
      {canSeparateCurves ? (
        <ContextMenuItem
          onClick={() => editor.document.paths.separateCurves(targetNodeIds)}
        >
          <LayerGlyph icon={UngroupIcon} strokeWidth={1.7} />
          Separate Curves
        </ContextMenuItem>
      ) : null}
      {canJoinCurves ? (
        <ContextMenuItem
          onClick={() => editor.document.paths.joinCurves(targetNodeIds)}
        >
          <LayerGlyph icon={ShapesIcon} strokeWidth={1.7} />
          Join Curves
        </ContextMenuItem>
      ) : null}
      {!canReleaseCompoundPath && canMakeCompoundPath ? (
        <ContextMenuItem
          onClick={() => editor.document.paths.makeCompound(targetNodeIds)}
        >
          <LayerGlyph icon={ShapesIcon} strokeWidth={1.7} />
          Make Compound Path
        </ContextMenuItem>
      ) : null}
      {compoundOperationTarget ? (
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <LayerGlyph icon={ShapesIcon} strokeWidth={1.7} />
            Compound Operation
          </ContextMenuSubTrigger>
          <ContextMenuSubPopup>
            <ContextMenuRadioGroup
              onValueChange={(value) => {
                editor.document.paths.setComposition(
                  compoundOperationTarget.nodeId,
                  value
                );
              }}
              value={currentOperation}
            >
              {BOOLEAN_VECTOR_COMPOUND_OPERATIONS.map((operation) => (
                <ContextMenuRadioItem
                  key={operation.value}
                  value={operation.value}
                >
                  {operation.label}
                </ContextMenuRadioItem>
              ))}
            </ContextMenuRadioGroup>
          </ContextMenuSubPopup>
        </ContextMenuSub>
      ) : null}
      <ContextMenuSeparator />
    </>
  );
};

export const FlipNodeContextMenuItems = ({
  canFlip,
  targetNodeIds,
}: {
  canFlip: boolean;
  targetNodeIds: string[];
}) => {
  const editor = useEditor();

  if (!canFlip) {
    return null;
  }

  return (
    <>
      <ContextMenuItem
        onClick={() =>
          editor.selection.transform.flip("horizontal", targetNodeIds)
        }
      >
        <LayerGlyph icon={FlipHorizontalIcon} strokeWidth={1.7} />
        Flip horizontal
        <ContextMenuShortcut>
          {LAYER_SHORTCUTS.flipHorizontal}
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        onClick={() =>
          editor.selection.transform.flip("vertical", targetNodeIds)
        }
      >
        <LayerGlyph icon={FlipVerticalIcon} strokeWidth={1.7} />
        Flip vertical
        <ContextMenuShortcut>
          {LAYER_SHORTCUTS.flipVertical}
        </ContextMenuShortcut>
      </ContextMenuItem>
    </>
  );
};
