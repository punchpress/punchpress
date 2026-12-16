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
  type LayerMaskState,
  type LayerPreviewHoverHandler,
  LayerRowThumbnails,
} from "./layer-row-thumbnails";
import { LayerTreeRowParts } from "./layer-tree-row-parts";
import type { SelectionModifiers } from "./use-layer-navigation";
import type { useLayerRename } from "./use-layer-rename";

const PRIMARY_CLASS_NAME =
  "flex h-full min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left text-inherit outline-none";

interface LayerRowPrimaryProps {
  locked: boolean;
  receiving: boolean;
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
  onNavigate: (event: React.KeyboardEvent) => void;
  onPreviewHover?: LayerPreviewHoverHandler;
  onPreviewLeave?: (nodeId: string) => void;
  onSelect: (event?: SelectionModifiers) => void;
  rename: ReturnType<typeof useLayerRename>;
}

export const LayerRowPrimary = ({
  locked,
  receiving,
  layer,
  maskState,
  onDoubleClick,
  onInspect,
  onNavigate,
  onPreviewHover,
  onPreviewLeave,
  onSelect,
  rename,
}: LayerRowPrimaryProps) => {
  const editor = useEditor();
  const nodeId = layer.node.id;
  const isVector = layer.node.type === "vector";
  const baseId = maskState?.clipBaseId ?? null;
  const { baseLabel, hasCompoundMenu } = useEditorValue((activeEditor) => ({
    baseLabel: baseId
      ? (activeEditor.nodes.getLayerRow(baseId)?.label ?? null)
      : null,
    hasCompoundMenu: isVector
      ? getCompoundVectorOperationTarget(activeEditor, nodeId)?.nodeId ===
        nodeId
      : false,
  }));
  const clip = maskState?.clip ?? null;
  const icon = (
    <LayerNodeIcon
      receiving={receiving}
      isGroup={layer.isGroup}
      nodeType={layer.node.type}
    />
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
      ? (event: SelectionModifiers) => {
          onSelect(event);

          if (!event.shiftKey && !event.metaKey && !event.ctrlKey) {
            editor.appearance.masks.edit("content", nodeId);
          }
        }
      : onSelect,
    onKeyDown: (event: React.KeyboardEvent) => {
      onNavigate(event);
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        rename.start();
      }
    },
    onDoubleClick: rename.start,
  };

  const nameClass = cn(
    "max-w-full font-medium group-data-selected/layer-row:font-semibold",
    layer.isContainer && "font-semibold"
  );
  const metadata = (
    <>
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
    </>
  );
  const label = (
    <div className="@container/name flex h-full min-w-0 flex-1 flex-col items-start justify-center leading-4">
      {rename.isRenaming ? (
        <>
          <Input
            unstyled
            nativeInput
            aria-label="Rename layer"
            className={cn(
              nameClass,
              "w-full leading-4 [&_input]:h-4 [&_input]:rounded-none [&_input]:bg-transparent [&_input]:p-0 [&_input]:leading-4 [&_input]:selection:bg-(--layer-text-selection)"
            )}
            {...rename.inputProps}
          />
          {metadata}
        </>
      ) : (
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
            className={nameClass}
            title={layer.label}
            data-clip-base={clip === "base" ? "" : undefined}
          >
            {layer.label}
          </LayerTreeRowParts.Label>
          {metadata}
        </button>
      )}
      {alphaLocked && <AlphaLockIndicator nodeId={nodeId} />}
    </div>
  );

  return (
    <LayerRowThumbnails.Root
      nodeId={nodeId}
      onPreviewHover={onPreviewHover}
      onPreviewLeave={onPreviewLeave}
      state={maskState}
    >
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
