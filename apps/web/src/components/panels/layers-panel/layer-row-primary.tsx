import type { NodeDocument } from "@punchpress/punch-schema";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getCompoundVectorOperationTarget } from "@/lib/vector-compound-operation";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { LayerCompoundOperationMenu } from "./layer-compound-operation-menu";
import { AlphaLockIndicator } from "./layer-inspector";
import { LayerNodeIcon } from "./layer-node-icon";
import { layerDetails } from "./layer-options";
import {
  LayerRowThumbnails,
  type LayerMaskState,
} from "./layer-row-thumbnails";
import { LayerTreeRowParts } from "./layer-tree-row-parts";
import type { useLayerRename } from "./use-layer-rename";

const PRIMARY_CLASS_NAME =
  "flex h-full min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left text-inherit outline-none";

interface LayerRowPrimaryProps {
  locked: boolean;
  layer: {
    isActive: boolean;
    isContainer: boolean;
    isGroup: boolean;
    isSelected: boolean;
    label: string;
    node: NodeDocument;
  };
  maskState: LayerMaskState;
  onDoubleClick: () => void;
  onInspect: () => void;
  onSelect: (event?: { shiftKey: boolean }) => void;
  rename: ReturnType<typeof useLayerRename>;
}

export const LayerRowPrimary = ({
  locked,
  layer,
  maskState,
  onDoubleClick,
  onInspect,
  onSelect,
  rename,
}: LayerRowPrimaryProps) => {
  const editor = useEditor();
  const nodeId = layer.node.id;
  const hasCompoundMenu = useEditorValue((editor) => {
    return getCompoundVectorOperationTarget(editor, nodeId)?.nodeId === nodeId;
  });
  const baseId = maskState?.clipBaseId;
  const baseLabel = useEditorValue((e) =>
    baseId ? e.nodes.getLayerRow(baseId)?.label : null
  );
  const clip = maskState?.clip ?? null;
  const icon = (
    <LayerNodeIcon isGroup={layer.isGroup} nodeType={layer.node.type} />
  );
  const showsIcon = ["group", "artboard", "empty", "text"].includes(
    layer.node.type
  );
  const details = layerDetails(layer.node);
  const alphaLocked = "alphaLocked" in layer.node && layer.node.alphaLocked;
  const selectButtonProps = {
    "aria-current": layer.isActive ? ("true" as const) : undefined,
    "aria-label": layer.label,
    "aria-pressed": layer.isSelected,
    "data-layer-node-id": layer.node.id,
    onClick: hasCompoundMenu
      ? (event: { shiftKey: boolean }) => {
          onSelect(event);

          if (!event.shiftKey) {
            editor.appearance.masks.edit("content", nodeId);
          }
        }
      : onSelect,
    onDoubleClick: rename.start,
  };

  if (rename.isRenaming) {
    return (
      <div className={PRIMARY_CLASS_NAME}>
        <LayerTreeRowParts.Icon>{icon}</LayerTreeRowParts.Icon>
        <Input
          className="min-w-0 flex-1"
          aria-label="Rename layer"
          nativeInput
          size="field"
          {...rename.inputProps}
        />
      </div>
    );
  }

  const label = (
    <div className="@container/name flex h-full min-w-0 flex-1 flex-col items-start justify-center">
      <button
        className={cn(
          PRIMARY_CLASS_NAME,
          alphaLocked && "h-auto flex-none",
          "w-full flex-col items-start justify-center gap-0 leading-4"
        )}
        type="button"
        {...selectButtonProps}
      >
        <LayerTreeRowParts.Label
          className={cn("max-w-full", layer.isContainer && "font-semibold")}
          title={layer.label}
          data-clip-base={clip === "base" ? "" : undefined}
        >
          {layer.label}
        </LayerTreeRowParts.Label>
        {!baseLabel && !alphaLocked && details && (
          <span className="text-muted-foreground max-w-full truncate text-(length:--chrome-text-sm) capitalize">
            {details}
          </span>
        )}
        {baseLabel && !alphaLocked && (
          <span
            className="text-foreground/70 max-w-full truncate text-(length:--chrome-text-sm) @max-[38px]/name:hidden"
            title={`Clipped to ${baseLabel}`}
          >
            Clipped
            <span className="@max-[78px]/name:sr-only"> to {baseLabel}</span>
          </span>
        )}
      </button>
      {alphaLocked && <AlphaLockIndicator nodeId={nodeId} />}
    </div>
  );

  return (
    <LayerRowThumbnails.Root nodeId={nodeId} state={maskState}>
      <div
        data-masked={maskState?.mask || maskState?.vectorMask ? "" : undefined}
        inert={locked}
        className={cn(
          PRIMARY_CLASS_NAME,
          "@container/layer",
          maskState?.mask && maskState.vectorMask && "gap-1.5",
          clip === "base" && "relative"
        )}
      >
        {clip === "base" && (
          <span
            aria-hidden="true"
            data-clip-stem=""
            className="bg-foreground/32 absolute start-[calc(var(--layer-preview-width)/2)] top-0 h-[calc((var(--layer-row-height)-var(--layer-preview-height))/2)] w-px"
          />
        )}
        <LayerRowThumbnails.ClipBranch />
        {hasCompoundMenu ? (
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
        {label}
        <LayerRowThumbnails.Masks onInspect={onInspect} />
      </div>
    </LayerRowThumbnails.Root>
  );
};
