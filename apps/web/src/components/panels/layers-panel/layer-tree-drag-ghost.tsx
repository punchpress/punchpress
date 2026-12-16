import { HiddenIcon, VisibleIcon } from "@/components/icons/layers";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { LayerGlyph } from "./layer-glyph";
import { LayerNodeIcon } from "./layer-node-icon";
import { LayerTreeRowParts } from "./layer-tree-row-parts";

export const LayerTreeDragGhost = ({ nodeId }: { nodeId: string }) => {
  const layer = useEditorValue((editor) => editor.nodes.getLayerRow(nodeId));

  const count = useEditorValue((e) =>
    e.selection.isSelected(nodeId) ? e.selection.ids.length : 1
  );
  if (!layer) {
    return null;
  }

  const VisibilityIcon = layer.isVisible ? VisibleIcon : HiddenIcon;

  return (
    <LayerTreeRowParts.Root
      className="cursor-grabbing border border-(--pane-border) bg-(--pane-surface) opacity-90 shadow-md"
      muted={!layer.isVisible}
    >
      <LayerTreeRowParts.Spacer />
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <LayerTreeRowParts.Icon>
          <LayerNodeIcon isGroup={layer.isGroup} nodeType={layer.node.type} />
        </LayerTreeRowParts.Icon>
        <LayerTreeRowParts.Label>
          {count > 1 ? `${count} layers` : layer.label}
        </LayerTreeRowParts.Label>
      </span>
      <span className="text-foreground/42 inline-flex size-(--field-icon-button) shrink-0 items-center justify-center">
        <LayerGlyph
          className="size-(--chrome-icon)"
          icon={VisibilityIcon}
          strokeWidth={1.8}
        />
      </span>
    </LayerTreeRowParts.Root>
  );
};
