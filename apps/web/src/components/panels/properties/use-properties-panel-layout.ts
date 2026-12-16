import { useEditorValue } from "../../../editor-react/use-editor-value";

export type PropertiesPanelLayout = ReturnType<typeof usePropertiesPanelLayout>;

export const usePropertiesPanelLayout = () => {
  return useEditorValue((editor, state) => {
    const inspection = editor.selection.getInspection(state.selectedNodeIds);
    const selectedNodeId =
      state.selectedNodeIds.length === 1 ? state.selectedNodeIds[0] : null;
    const pathNodeId = selectedNodeId
      ? editor.tools.pathEditing.getTargetNodeId(selectedNodeId)
      : null;
    const pathNodeType = pathNodeId ? editor.nodes.get(pathNodeId)?.type : null;
    const pathInspector =
      editor.tools.pathEditing.getInspectorState(selectedNodeId);
    const showsPathPointCorner = Boolean(
      pathNodeId && pathInspector.showsPathPointCornerRadius
    );
    const showsPathCorners = Boolean(
      pathNodeType === "path" &&
      !showsPathPointCorner &&
      pathInspector.pathCornerRadiusSummary
    );
    const rasterTool = editor.tools.getBrushSettings(state.activeTool)
      ? (state.activeTool as string)
      : null;
    const selectionTool = editor.raster.isPixelSelectionTool(state.activeTool)
      ? (state.activeTool as string)
      : null;

    return {
      bootstrapError: editor.nodes.fonts.bootstrapError as string | null,
      bootstrapState: editor.nodes.fonts.bootstrapState as string,
      canDelete: inspection.canDelete,
      hasAppearance: inspection.hasAppearance || inspection.hasOpacity,
      hasSelectionColors: inspection.hasSelectionColors,
      nodeId: inspection.nodeId,
      nodeType: inspection.nodeType,
      pathNodeId,
      rasterTool,
      selectionKind: inspection.selectionKind,
      selectionTool,
      showsPathCorners,
      showsPathPointCorner,
    };
  });
};
