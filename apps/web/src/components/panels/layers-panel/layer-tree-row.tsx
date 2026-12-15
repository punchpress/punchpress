import type { Editor } from "@punchpress/engine";
import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { type CSSProperties, memo } from "react";
import { NodeContextMenuItems } from "@/components/context-menus/node-context-menu-items";
import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { SortableItem } from "@/components/ui/sortable-list";
import { cn } from "@/lib/utils";
import { PERF_COUNTERS, PERF_SPANS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { toggleClippingAtRowBoundary } from "./clip-boundary-click";
import { LayerGlyph } from "./layer-glyph";
import { LayerInspector } from "./layer-inspector";
import { LayerRowPrimary } from "./layer-row-primary";
import { LayerTreeRowParts } from "./layer-tree-row-parts";
import { maskDrop } from "./mask-drag";
import { useLayerRename } from "./use-layer-rename";

const DENSE_LAYER_CHILD_COUNT = 300;

const getFocusParentId = (parentId: string | null | undefined) => {
  return parentId && parentId !== ROOT_PARENT_ID ? parentId : null;
};

const handleLayerDoubleClick = ({
  editor,
  isContainer,
  isSelected,
  node,
  nodeId,
  selectedCount,
}: {
  editor: Editor;
  isContainer: boolean;
  isSelected: boolean;
  node: NodeDocument;
  nodeId: string;
  selectedCount: number;
}) => {
  if (isContainer) {
    if (!(isSelected && selectedCount === 1)) {
      editor.selection.select(nodeId);
      return;
    }

    editor.selection.setFocusedGroup(nodeId);
    editor.selection.clearPreservingFocus();
    return;
  }

  editor.selection.setFocusedGroup(getFocusParentId(node.parentId));

  if (
    node.type === "text" &&
    editor.nodes.getEditCapabilities(nodeId)?.canEditText
  ) {
    editor.tools.textEditing.start(node);
    return;
  }

  if (
    editor.nodes.getEditCapabilities(nodeId)?.requiresPathEditing &&
    editor.tools.pathEditing.start(nodeId)
  ) {
    editor.tools.setActive("node");
  }
};

interface LayerTreeRowProps {
  collapsedGroupIds: ReadonlySet<string>;
  depth?: number;
  expandedDenseGroupIds: ReadonlySet<string>;
  nodeId: string;
  inspectorOpen: boolean;
  onInspect: (nodeId: string | null) => void;
  onToggleCollapse: (
    nodeId: string,
    options?: { defaultCollapsed?: boolean }
  ) => void;
  sortable?: boolean;
}

export const LayerTreeRow = memo(function LayerTreeRow({
  collapsedGroupIds,
  depth = 0,
  expandedDenseGroupIds,
  nodeId,
  inspectorOpen,
  onInspect,
  onToggleCollapse,
  sortable = true,
}: LayerTreeRowProps) {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelLayerRow);
  const editor = useEditor();
  const layer = useEditorValue(
    (editor) => editor.nodes.getLayerRow(nodeId),
    PERF_SPANS.layerRowSelectorLayer
  );
  const { childCount, isHovered } = useEditorValue((editor, state) => {
    return {
      childCount: editor.nodes.getChildIds(nodeId).length,
      isHovered: state.hoveredNodeId === nodeId,
    };
  }, PERF_SPANS.layerRowSelectorState);
  const maskState = useEditorValue((e) =>
    e.appearance.masks.getLayerState(nodeId)
  );
  const rename = useLayerRename(nodeId, layer?.label);

  if (!layer) {
    return null;
  }

  const isDenseContainer = childCount > DENSE_LAYER_CHILD_COUNT;
  const isExpanded =
    !collapsedGroupIds.has(nodeId) &&
    (!isDenseContainer || expandedDenseGroupIds.has(nodeId));
  const VisibilityIcon = layer.isVisible ? VisibleIcon : HiddenIcon;
  const focusParentId = getFocusParentId(layer.node.parentId);
  const isHighlighted = layer.isSelected || layer.isActive;
  let rowState: "hovered" | "idle" | "selected" = "idle";

  if (isHighlighted) {
    rowState = "selected";
  } else if (isHovered) {
    rowState = "hovered";
  }

  const handleSelect = (event = { shiftKey: false }) => {
    editor.selection.setFocusedGroup(focusParentId);

    if (event.shiftKey) {
      editor.selection.toggle(nodeId);
      return;
    }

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

  const renderRow = ({
    dragHandleProps = {},
    isDragging = false,
    itemStyle,
    setItemRef,
  }: {
    dragHandleProps?: Record<string, unknown>;
    isDragging?: boolean;
    itemStyle?: CSSProperties;
    setItemRef?: (node: HTMLElement | null) => void;
  } = {}) => {
    return (
      <div
        className={cn("w-full", isDragging && "z-20 opacity-35")}
        data-clipped-layer={maskState?.clip === "clipped" ? "" : undefined}
        ref={setItemRef}
        style={itemStyle}
      >
        <ContextMenu>
          <ContextMenuTrigger
            className="block w-full"
            onContextMenuCapture={() => {
              if (!layer.isSelected) {
                handleSelect({ shiftKey: false });
              }
            }}
            onPointerEnter={() => editor.selection.setHoveredNode(nodeId)}
            onPointerLeave={() => {
              if (editor.selection.hoveredNodeId !== nodeId) {
                return;
              }

              editor.selection.setHoveredNode(null);
            }}
          >
            <LayerTreeRowParts.Root
              data-active-layer={layer.isActive ? "true" : undefined}
              data-layer-row-id={nodeId}
              {...maskDrop(editor, nodeId)}
              depth={depth}
              muted={!layer.isVisible}
              onClickCapture={(event) => {
                if (toggleClippingAtRowBoundary(editor, nodeId, event)) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
              state={rowState}
              {...(rename.isRenaming ? {} : dragHandleProps)}
            >
              {layer.isContainer ? (
                <LayerTreeRowParts.Disclosure
                  expanded={isExpanded}
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleCollapse(nodeId, {
                      defaultCollapsed: isDenseContainer,
                    });
                  }}
                />
              ) : (
                <LayerTreeRowParts.Spacer />
              )}

              <LayerRowPrimary
                layer={layer}
                maskState={maskState}
                onDoubleClick={handleDoubleClick}
                onInspect={() => onInspect(nodeId)}
                onSelect={handleSelect}
                rename={rename}
              />

              {maskState ? (
                <LayerInspector
                  nodeId={nodeId}
                  label={layer.label}
                  selected={isHighlighted}
                  open={inspectorOpen}
                  onOpenChange={(next) => {
                    if (next && !layer.isActive) handleSelect();
                    onInspect(next ? nodeId : null);
                  }}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-(--field-icon-button) shrink-0"
                />
              )}
              <LayerTreeRowParts.Action
                title="Option-click to isolate or restore visibility"
                aria-label={layer.visibilityLabel}
                onClick={(event) => {
                  event.stopPropagation();
                  if (event.altKey) editor.nodes.solo(nodeId);
                  else editor.nodes.toggleVisibility(nodeId);
                }}
                onPointerDown={(event) => event.stopPropagation()}
                pinned
              >
                <LayerGlyph icon={VisibilityIcon} strokeWidth={1.8} />
              </LayerTreeRowParts.Action>
            </LayerTreeRowParts.Root>
          </ContextMenuTrigger>

          <NodeContextMenuItems
            nodeId={nodeId}
            onStartRenaming={rename.start}
          />
        </ContextMenu>
      </div>
    );
  };

  return sortable ? (
    <SortableItem id={nodeId}>
      {({ dragHandleProps, isDragging, itemStyle, setItemRef }) =>
        renderRow({ dragHandleProps, isDragging, itemStyle, setItemRef })
      }
    </SortableItem>
  ) : (
    renderRow()
  );
});
