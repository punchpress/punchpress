import { useEditorSurfaceSelection } from "@/editor-react/use-editor-surface-selection";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { CanvasTextEditUnderline } from "../visuals/text-edit-underline";
import { CanvasMultiSelectionForeground } from "./multi-selection-foreground";
import { CanvasSingleSelectionForeground } from "./single-selection-foreground";

export const CanvasSelectionForeground = ({
  viewportRevision,
}: {
  viewportRevision: number;
}) => {
  const overlayState = useEditorValue((editor) => {
    return editor.nodes.getCanvasTransformOverlayState();
  });

  const auditioning = useEditorSurfaceSelection((editor) =>
    editor.nodes.fonts.isBrowsing()
  );
  if (auditioning) return null;
  if (overlayState?.mode === "single" && overlayState.selectedNodeId) {
    return (
      <>
        <CanvasSingleSelectionForeground
          isDraggable={overlayState.isDraggable}
          isResizable={overlayState.isResizable}
          isRotatable={overlayState.isRotatable}
          nodeId={overlayState.selectedNodeId}
          selectionGhost={overlayState.selectionGhost || null}
        />
        <CanvasTextEditUnderline viewportRevision={viewportRevision} />
      </>
    );
  }

  if (overlayState?.mode === "multi") {
    return (
      <>
        <CanvasMultiSelectionForeground
          isDraggable={overlayState.isDraggable}
          isResizable={overlayState.isResizable}
          isRotatable={overlayState.isRotatable}
          nodeIds={overlayState.nodeIds}
          selectedGroupNodeId={overlayState.selectedGroupNodeId}
        />
        <CanvasTextEditUnderline viewportRevision={viewportRevision} />
      </>
    );
  }

  return <CanvasTextEditUnderline viewportRevision={viewportRevision} />;
};
