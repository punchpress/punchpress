import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getCompoundVectorOperationTarget } from "@/lib/vector-compound-operation";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { LayerCompoundOperationMenu } from "./layer-compound-operation-menu";
import { LayerNodeIcon } from "./layer-node-icon";
import { LayerRowThumbnails } from "./layer-row-thumbnails";
import { LayerTreeRowParts } from "./layer-tree-row-parts";
import type { useLayerRename } from "./use-layer-rename";

const PRIMARY_CLASS_NAME =
  "flex h-full min-w-0 flex-1 items-center gap-1.5 border-0 bg-transparent p-0 text-left text-inherit outline-none";

interface LayerRowPrimaryProps {
  layer: {
    isActive: boolean;
    isContainer: boolean;
    isGroup: boolean;
    isSelected: boolean;
    label: string;
    node: { id: string; type: string };
  };
  onDoubleClick: () => void;
  onSelect: (event?: { shiftKey: boolean }) => void;
  rename: ReturnType<typeof useLayerRename>;
}

// The thumbnails and name of a layer row: the content thumbnail (or node
// icon, or compound-operation menu for compound vectors), mask thumbnails,
// and the name's select button, or the rename input while renaming.
export const LayerRowPrimary = ({
  layer,
  onDoubleClick,
  onSelect,
  rename,
}: LayerRowPrimaryProps) => {
  const editor = useEditor();
  const nodeId = layer.node.id;
  const hasCompoundMenu = useEditorValue((editor) => {
    return getCompoundVectorOperationTarget(editor, nodeId)?.nodeId === nodeId;
  });
  const maskState = useEditorValue((editor) =>
    editor.getLayerMaskState(nodeId)
  );
  const clip = maskState?.clip ?? null;
  const icon = (
    <LayerNodeIcon isGroup={layer.isGroup} nodeType={layer.node.type} />
  );
  // Containers and empty layers keep their node icon, as Photoshop groups
  // show a folder; every other layer shows its content thumbnail.
  const showsIcon = layer.isContainer || layer.node.type === "empty";
  const selectButtonProps = {
    "aria-current": layer.isActive ? ("true" as const) : undefined,
    "aria-label": layer.label,
    "aria-pressed": layer.isSelected,
    "data-layer-node-id": layer.node.id,
    // A compound vector's menu stands in for its content thumbnail, so its
    // name is the way back from a mask to the content, out of mask view.
    onClick: hasCompoundMenu
      ? (event: { shiftKey: boolean }) => {
          onSelect(event);

          if (!event.shiftKey) {
            editor.editMask("content", nodeId);
          }
        }
      : onSelect,
    onDoubleClick,
    type: "button" as const,
  };

  if (layer.isContainer && rename.isRenaming) {
    return (
      <div className={PRIMARY_CLASS_NAME}>
        <LayerTreeRowParts.Icon>{icon}</LayerTreeRowParts.Icon>
        <Input
          className="min-w-0 flex-1"
          nativeInput
          size="field"
          {...rename.inputProps}
        />
      </div>
    );
  }

  const label = (
    <button className={PRIMARY_CLASS_NAME} type="button" {...selectButtonProps}>
      <LayerTreeRowParts.Label
        className={cn(clip === "base" && "underline underline-offset-2")}
        data-clip-base={clip === "base" ? "" : undefined}
      >
        {layer.label}
      </LayerTreeRowParts.Label>
    </button>
  );

  return (
    <LayerRowThumbnails.Root nodeId={nodeId} state={maskState}>
      <div className={PRIMARY_CLASS_NAME}>
        <LayerRowThumbnails.ClipArrow />
        {hasCompoundMenu ? (
          // The icon is the compound-operation menu trigger here, so it stays
          // exposed to assistive technology.
          <LayerTreeRowParts.Icon aria-hidden={undefined}>
            <LayerCompoundOperationMenu
              className="inline-flex items-center justify-center"
              label={layer.label}
              nodeId={layer.node.id}
              nodeType={layer.node.type}
              onSelect={onSelect}
            />
          </LayerTreeRowParts.Icon>
        ) : (
          <LayerRowThumbnails.Content
            onDoubleClick={onDoubleClick}
            onSelect={onSelect}
          >
            {showsIcon ? icon : undefined}
          </LayerRowThumbnails.Content>
        )}
        <LayerRowThumbnails.Masks />
        {label}
      </div>
    </LayerRowThumbnails.Root>
  );
};
