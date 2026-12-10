import { useEditorValue } from "../../../editor-react/use-editor-value";

// The first selected node's first visible solid fill, or null when the
// selection has none to show.
export const useSelectionFillColor = () => {
  return useEditorValue((editor, state) => {
    const nodeId = state.selectedNodeIds[0];
    const node = nodeId ? editor.getNode(nodeId) : null;
    const fill = node?.appearance?.fills?.find((layer) => layer.enabled);

    return fill?.paint?.kind === "solid" ? (fill.paint.color as string) : null;
  });
};
