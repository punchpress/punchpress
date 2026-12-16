import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { LayerTreeRowParts } from "./layer-tree-row-parts";

export const LayerContourListRow = ({
  contourIndex,
  branches,
  nodeId,
}: {
  contourIndex: number;
  branches: string;
  nodeId: string;
}) => {
  const editor = useEditor();
  const { hasSegments, isClosed, isSelected } = useEditorValue(
    (activeEditor, state) => {
      const contour =
        activeEditor.nodes.getEditableContours(nodeId)[contourIndex];

      return {
        hasSegments: contour?.segments.length > 0,
        isClosed: Boolean(contour?.closed),
        isSelected:
          state.pathEditingNodeId === nodeId &&
          state.pathEditingPoint?.contourIndex === contourIndex,
      };
    }
  );

  const handleSelect = () => {
    editor.selection.select(nodeId);
    if (editor.tools.pathEditing.start(nodeId)) {
      editor.tools.setActive("node");
    }

    if (hasSegments) {
      editor.tools.pathEditing.setPoint({
        contourIndex,
        segmentIndex: 0,
      });
    }
  };

  return (
    <LayerTreeRowParts.Root
      className={isSelected ? undefined : "hover:bg-(--pane-hover)"}
      branches={branches}
      state={isSelected ? "selected" : "idle"}
    >
      <LayerTreeRowParts.Spacer />
      <button
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 border-0 bg-transparent p-0 text-left text-inherit outline-none"
        onClick={handleSelect}
        type="button"
      >
        <LayerTreeRowParts.Icon />
        <LayerTreeRowParts.Label className="text-foreground/72 flex-1 group-data-selected/layer-row:text-inherit">
          {`Contour ${contourIndex + 1}`}
        </LayerTreeRowParts.Label>
        <span className="shrink-0 text-(length:--section-title-text) font-semibold tracking-(--section-title-tracking) text-(--section-title-color) uppercase">
          {isClosed ? "closed" : "open"}
        </span>
      </button>
      <span aria-hidden="true" className="w-(--field-icon-button) shrink-0" />
    </LayerTreeRowParts.Root>
  );
};
