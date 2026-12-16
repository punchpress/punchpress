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
import { getFocusParentId, handleLayerDoubleClick } from "./layer-activation";
import { LayerGlyph } from "./layer-glyph";
import { LayerInspector } from "./layer-inspector";
import { LayerLock, LayerMenuOptions } from "./layer-options";
import { LayerRowPrimary } from "./layer-row-primary";
import { LayerTreeRowParts } from "./layer-tree-row-parts";
import { type DisclosureScope, isLayerExpanded } from "./layers-list-helpers";
import { maskDrop } from "./mask-drag";
import type {
  SelectionModifiers,
  useLayerNavigation,
} from "./use-layer-navigation";
import { useLayerRename } from "./use-layer-rename";

interface LayerTreeRowProps {
  navigation: ReturnType<typeof useLayerNavigation>;
  expanded: ReadonlyMap<string, boolean>;
  branches: string;
  dropPosition?: string;
  filtering: boolean;
  hasVisibleChildren: boolean;

  nodeId: string;
  inspectorOpen: boolean;
  onInspect: (nodeId: string | null) => void;
  onDisclosure: (scope: DisclosureScope, open: boolean, nodeId: string) => void;
  sortable?: boolean;
}

export const LayerTreeRow = memo(function LayerTreeRow({
  expanded,
  navigation,
  branches,
  dropPosition,
  filtering,
  hasVisibleChildren,

  nodeId,
  inspectorOpen,
  onInspect,
  onDisclosure,
  sortable = true,
}: LayerTreeRowProps) {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelLayerRow);
  const editor = useEditor();
  const layer = useEditorValue(
    (editor) => editor.nodes.getLayerRow(nodeId),
    PERF_SPANS.layerRowSelectorLayer
  );
  const { childCount, isHovered, locked } = useEditorValue((editor, state) => {
    return {
      locked: editor.nodes.isLocked(nodeId),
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
              data-drop-position={dropPosition}
              data-group={layer.isGroup ? "" : undefined}
              data-active-layer={layer.isActive ? "true" : undefined}
              data-layer-row-id={nodeId}
              {...(locked ? {} : maskDrop(editor, nodeId))}
              data-locked={locked ? "" : undefined}
              branches={branches}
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
              {...(locked || rename.isRenaming ? {} : dragHandleProps)}
            >
              {!filtering &&
              layer.isContainer &&
              (hasVisibleChildren || !isExpanded) ? (
                <LayerTreeRowParts.Disclosure
                  data-layer-alt-action=""
                  title="⌘/Ctrl-click for top-level folders · Option/Alt-click for this branch · Combine both for all levels"
                  onPointerDown={(event) => event.stopPropagation()}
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
                      scope === "roots" && branches.length > 0
                        ? false
                        : !isExpanded,
                      nodeId
                    );
                  }}
                />
              ) : (
                <LayerTreeRowParts.Spacer />
              )}

              <LayerRowPrimary
                locked={locked}
                layer={layer}
                maskState={maskState}
                onDoubleClick={handleDoubleClick}
                onInspect={() => onInspect(nodeId)}
                onNavigate={navigation.onKeyDown}
                onSelect={handleSelect}
                rename={rename}
              />

              <LayerLock node={layer.node} locked={locked} />
              {!locked && maskState ? (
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
                data-layer-alt-action=""
                title="Option/Alt-click to isolate or restore visibility"
                data-layer-eye={nodeId}
                aria-label={layer.visibilityLabel}
                onClick={(event) => {
                  event.stopPropagation();
                  if (event.altKey) editor.nodes.solo(nodeId);
                  else if (event.detail === 0)
                    editor.nodes.toggleVisibility(nodeId);
                }}
                onPointerDown={(event) => event.stopPropagation()}
                pinned
              >
                <LayerGlyph icon={VisibilityIcon} strokeWidth={1.8} />
              </LayerTreeRowParts.Action>
            </LayerTreeRowParts.Root>
          </ContextMenuTrigger>

          {!locked && (
            <NodeContextMenuItems
              options={<LayerMenuOptions node={layer.node} />}
              nodeId={nodeId}
              onStartRenaming={rename.start}
            />
          )}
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
