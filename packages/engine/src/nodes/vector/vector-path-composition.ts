import type {
  NodeDocument,
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

export type VectorPathComposition = NonNullable<
  VectorNodeDocument["pathComposition"]
>;

export const DEFAULT_VECTOR_PATH_COMPOSITION: VectorPathComposition =
  "independent";

export const BOOLEAN_PATH_COMPOSITIONS = new Set<string>([
  "unite",
  "subtract",
  "intersect",
  "exclude",
]);

export const VECTOR_PATH_COMPOSITIONS = new Set<string>([
  DEFAULT_VECTOR_PATH_COMPOSITION,
  "compound-fill",
  ...BOOLEAN_PATH_COMPOSITIONS,
]);

export const getVectorPathComposition = (
  node: NodeDocument | null | undefined
): VectorPathComposition | null => {
  return node?.type === "vector"
    ? (node.pathComposition ?? DEFAULT_VECTOR_PATH_COMPOSITION)
    : null;
};

export const isBooleanPathComposition = (
  pathComposition: string | null | undefined
) => {
  return Boolean(
    pathComposition && BOOLEAN_PATH_COMPOSITIONS.has(pathComposition)
  );
};

export const isVectorPathComposition = (
  pathComposition: string | null | undefined
): pathComposition is VectorPathComposition => {
  return Boolean(
    pathComposition && VECTOR_PATH_COMPOSITIONS.has(pathComposition)
  );
};

export const getVectorBooleanMethodName = (
  pathComposition: string | null | undefined
): "exclude" | "intersect" | "subtract" | "unite" => {
  switch (pathComposition ?? "unite") {
    case "subtract":
      return "subtract";
    case "intersect":
      return "intersect";
    case "exclude":
      return "exclude";
    default:
      return "unite";
  }
};

export const getVectorChildPathNodes = (
  editor: Editor,
  nodeId: string
): PathNodeDocument[] => {
  return editor.nodes
    .getChildIds(nodeId)
    .map((childNodeId: string) => editor.nodes.get(childNodeId))
    .filter(
      (childNode: NodeDocument | null): childNode is PathNodeDocument =>
        childNode?.type === "path"
    );
};

export const getVectorPathEditingChildId = (editor: Editor, nodeId: string) => {
  return getVectorChildPathNodes(editor, nodeId).at(-1)?.id || null;
};
