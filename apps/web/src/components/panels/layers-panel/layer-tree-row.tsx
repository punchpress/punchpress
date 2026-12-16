import { memo } from "react";
import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { isLayerListScrolling } from "@/editor-react/layer-scroll-activity";
import { cn } from "@/lib/utils";
import { PERF_COUNTERS, PERF_SPANS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { toggleClippingAtRowBoundary } from "./clip-boundary-click";
import { getFocusParentId, handleLayerDoubleClick } from "./layer-activation";
import { LayerGlyph } from "./layer-glyph";
import { LayerInspector } from "./layer-inspector";
import { LayerLock } from "./layer-options";
import { LayerRowPrimary } from "./layer-row-primary";
import type { LayerPreviewHoverHandler } from "./layer-row-thumbnails";
import { LayerTreeRowParts } from "./layer-tree-row-parts";
import { type DisclosureScope, isLayerExpanded } from "./layers-list-helpers";
import { maskDrop } from "./mask-drag";
import type {
  SelectionModifiers,
  useLayerNavigation,
} from "./use-layer-navigation";
import { useLayerRename } from "./use-layer-rename";

interface LayerTreeRowProps {
  depth: number;
  dropPosition?: string;
  expanded: ReadonlyMap<string, boolean>;
  filtering: boolean;
  hasVisibleChildren: boolean;
  inspectorOpen: boolean;
  isDragging?: boolean;
  navigation: ReturnType<typeof useLayerNavigation>;
  nodeId: string;
  onDisclosure: (scope: DisclosureScope, open: boolean, nodeId: string) => void;
  onInspect: (nodeId: string | null) => void;
  onPreviewHover?: LayerPreviewHoverHandler;
  onPreviewLeave?: (nodeId: string) => void;
  onRenamingChange?: (nodeId: string | null) => void;
  overlay?: boolean;
  renaming?: boolean;
}

const ROW_CONTAIN_STYLE = { contain: "layout style" } as const;

export const LayerTreeRow = memo(function LayerTreeRow({
  depth,
  dropPosition,
  expanded,
  filtering,
  hasVisibleChildren,
  inspectorOpen,
  isDragging = false,
  navigation,
  nodeId,
  onDisclosure,
  onInspect,
  onPreviewHover,
  onPreviewLeave,
  onRenamingChange,
  overlay = false,
  renaming = false,
}: LayerTreeRowProps) {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelLayerRow);
  const editor = useEditor();
  const rowData = useEditorValue((activeEditor, state) => {
    const layer = activeEditor.nodes.getLayerRow(nodeId);
    if (!layer) {
      return null;
    }

    const maskState = activeEditor.appearance.masks.getLayerState(nodeId);

    return {
      childCount: activeEditor.nodes.getChildIds(nodeId).length,
      clip: maskState?.clip ?? null,
      clipBaseId: maskState?.clipBaseId,
      editPart: maskState?.editPart ?? null,
      hasMaskState: maskState !== null,
      isActive: layer.isActive,
      isContainer: layer.isContainer,
      isGroup: layer.isGroup,
      isHovered: !overlay && state.hoveredNodeId === nodeId,
      isSelected: layer.isSelected,
      isVisible: layer.isVisible,
      label: layer.label,
      locked: activeEditor.nodes.isLocked(nodeId),
      mask: maskState?.mask ?? null,
      maskLinked: maskState?.maskLinked ?? false,
      maskViewed: maskState?.maskViewed ?? false,
      node: layer.node,
      vectorMask: maskState?.vectorMask ?? null,
      vectorMaskLinked: maskState?.vectorMaskLinked ?? false,
      visibilityLabel: layer.visibilityLabel,
    };
  }, PERF_SPANS.layerRowSelectorLayer);
  const rename = useLayerRename(
    nodeId,
    rowData?.label,
    renaming,
    onRenamingChange
  );

  if (!rowData) {
    return null;
  }

  const { childCount, isHovered, locked } = rowData;
  const layer = {
    isActive: rowData.isActive,
    isContainer: rowData.isContainer,
    isGroup: rowData.isGroup,
    isSelected: rowData.isSelected,
    isVisible: rowData.isVisible,
    label: rowData.label,
    node: rowData.node,
    visibilityLabel: rowData.visibilityLabel,
  };
  const maskState = rowData.hasMaskState
    ? {
        clip: rowData.clip,
        clipBaseId: rowData.clipBaseId,
        editPart: rowData.editPart,
        mask: rowData.mask,
        maskLinked: rowData.maskLinked,
        maskViewed: rowData.maskViewed,
        vectorMask: rowData.vectorMask,
        vectorMaskLinked: rowData.vectorMaskLinked,
      }
    : null;
  const isExpanded = isLayerExpanded(expanded, nodeId, childCount);
  const VisibilityIcon = layer.isVisible ? VisibleIcon : HiddenIcon;
  const focusParentId = getFocusParentId(layer.node.parentId);
  const isHighlighted = layer.isSelected || layer.isActive;
  let rowState: "hovered" | "idle" | "selected" = "idle";

  if (isHighlighted) {
    rowState = "selected";
  } else if (isHovered) {
    rowState = "hovered";
  }

  const handleSelect = (event: SelectionModifiers = { shiftKey: false }) => {
    if (locked) return;
    editor.selection.setFocusedGroup(focusParentId);

    if (navigation.select(nodeId, event)) return;

    if (layer.node.type === "path" && editor.tools.active === "node") {
      if (editor.tools.pathEditing.start(nodeId)) {
        editor.tools.setActive("node");
      }
      return;
    }

    if (layer.node.type === "path" && editor.tools.pathEditing.nodeId) {
      editor.tools.pathEditing.start(nodeId);
      return;
    }

    editor.selection.select(nodeId);
  };

  const handleDoubleClick = () => {
    handleLayerDoubleClick({
      editor,
      isContainer: layer.isContainer,
      isSelected: layer.isSelected,
      node: layer.node,
      nodeId,
      selectedCount: editor.selection.ids.length,
    });
  };

  return (
    <div
      className={cn("w-full", isDragging && !layer.isSelected && "opacity-35")}
      data-clipped-layer={maskState?.clip === "clipped" ? "" : undefined}
      onPointerEnter={
        overlay
          ? undefined
          : () => {
              if (!isLayerListScrolling()) {
                editor.selection.setHoveredNode(nodeId);
              }
            }
      }
      onPointerLeave={
        overlay
          ? undefined
          : () => {
              if (editor.selection.hoveredNodeId === nodeId) {
                editor.selection.setHoveredNode(null);
              }
            }
      }
      style={overlay ? undefined : ROW_CONTAIN_STYLE}
    >
      <LayerTreeRowParts.Root
        data-active-layer={layer.isActive ? "true" : undefined}
        data-drop-position={dropPosition}
        data-group={layer.isGroup ? "" : undefined}
        data-layer-row-id={nodeId}
        data-locked={locked ? "" : undefined}
        data-renaming={rename.isRenaming ? "" : undefined}
        depth={depth}
        muted={!layer.isVisible}
        onClick={(event) => {
          if (event.target === event.currentTarget && !rename.isRenaming)
            handleSelect(event);
        }}
        onClickCapture={(event) => {
          if (toggleClippingAtRowBoundary(editor, nodeId, event)) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        state={rowState}
        {...(locked || overlay ? {} : maskDrop(editor, nodeId))}
      >
        {!filtering &&
        layer.isContainer &&
        (hasVisibleChildren || !isExpanded) ? (
          <LayerTreeRowParts.Disclosure
            data-layer-alt-action=""
            expanded={isExpanded}
            onClick={(event) => {
              event.stopPropagation();
              const acrossDocument = event.metaKey || event.ctrlKey;
              const scope = acrossDocument
                ? event.altKey
                  ? "all"
                  : "roots"
                : event.altKey
                  ? "branch"
                  : "single";
              onDisclosure(
                scope,
                scope === "roots" && depth > 0 ? false : !isExpanded,
                nodeId
              );
            }}
            onPointerDown={(event) => event.stopPropagation()}
            title="⌘/Ctrl-click for top-level folders · Option/Alt-click for this branch · Combine both for all levels"
          />
        ) : (
          <LayerTreeRowParts.Spacer />
        )}

        <LayerRowPrimary
          layer={layer}
          locked={locked}
          maskState={maskState}
          onDoubleClick={handleDoubleClick}
          onInspect={() => onInspect(nodeId)}
          onNavigate={navigation.onKeyDown}
          onPreviewHover={overlay ? undefined : onPreviewHover}
          onPreviewLeave={overlay ? undefined : onPreviewLeave}
          onSelect={handleSelect}
          receiving={dropPosition === "inside"}
          rename={rename}
        />

        <LayerLock locked={locked} node={layer.node} />
        {!locked && maskState ? (
          <LayerInspector
            label={layer.label}
            nodeId={nodeId}
            onOpenChange={(next) => {
              if (next && !layer.isActive) handleSelect();
              onInspect(next ? nodeId : null);
            }}
            open={inspectorOpen}
            selected={isHighlighted}
          />
        ) : (
          <span
            aria-hidden="true"
            className="w-(--field-icon-button) shrink-0"
          />
        )}
        <LayerTreeRowParts.Action
          aria-label={layer.visibilityLabel}
          data-layer-alt-action=""
          data-layer-eye={nodeId}
          onClick={(event) => {
            event.stopPropagation();
            if (event.altKey) editor.nodes.solo(nodeId);
            else if (event.detail === 0) editor.nodes.toggleVisibility(nodeId);
          }}
          onPointerDown={(event) => event.stopPropagation()}
          pinned
          title="Option/Alt-click to isolate or restore visibility"
        >
          <LayerGlyph icon={VisibilityIcon} strokeWidth={1.8} />
        </LayerTreeRowParts.Action>
      </LayerTreeRowParts.Root>
    </div>
  );
});
