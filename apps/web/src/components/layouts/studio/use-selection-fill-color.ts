import { useEditorValue } from "../../../editor-react/use-editor-value";

export const useSelectionFillColor = () => {
  return useEditorValue((editor, state) => {
    const nodeId = state.selectedNodeIds[0];
    const node = nodeId ? editor.nodes.get(nodeId) : null;
    const fill =
      node && "appearance" in node
        ? node.appearance.fills.find(
            (layer: { enabled: boolean }) => layer.enabled
          )
        : undefined;

    return fill?.paint?.kind === "solid" ? (fill.paint.color as string) : null;
  });
};
