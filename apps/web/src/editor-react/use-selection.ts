import { useValue } from "./use-value";

interface SelectionValue {
  ids: string[];
  nodes: unknown[];
}

const isSameSelection = (left: SelectionValue, right: SelectionValue) => {
  return (
    left.ids.length === right.ids.length &&
    left.ids.every((id, index) => id === right.ids[index]) &&
    left.nodes.every((node, index) => node === right.nodes[index])
  );
};

export const useSelection = () => {
  return useValue(
    (editor): SelectionValue => ({
      ids: editor.selectedNodeIds,
      nodes: editor.selectedNodes,
    }),
    isSameSelection
  );
};
