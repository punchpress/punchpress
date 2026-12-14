import type { Editor } from "../../../editor";

type PathEditingInspectorState = ReturnType<typeof buildInspectorState>;

interface CachedInspectorState {
  inputs: unknown[];
  state: PathEditingInspectorState;
}

const cacheByEditor = new WeakMap<object, CachedInspectorState>();

export const getPathEditingInspectorState = (
  editor: Editor,
  nodeId: string | null
): PathEditingInspectorState => {
  const inputs = [
    nodeId,
    nodeId ? editor.nodes.get(nodeId) : null,
    editor.pathEditingNodeId,
    editor.pathEditingPoint,
    editor.pathEditingPoints,
  ];
  const cached = cacheByEditor.get(editor);

  if (cached?.inputs.every((input, index) => input === inputs[index])) {
    return cached.state;
  }

  const state = buildInspectorState(editor, nodeId);

  cacheByEditor.set(editor, { inputs, state });

  return state;
};

const buildInspectorState = (editor: Editor, nodeId: string | null) => {
  const selectedPathPoint =
    nodeId &&
    editor.pathEditingNodeId === nodeId &&
    editor.pathEditingPoints.length === 1 &&
    editor.pathEditingPoint
      ? editor.pathEditingPoint
      : null;
  const showsPathPointCornerRadius = Boolean(
    nodeId &&
    selectedPathPoint &&
    editor.canRoundPathPoint(nodeId, selectedPathPoint)
  );
  const pathCornerRadiusSummary =
    nodeId && !showsPathPointCornerRadius
      ? editor.getPathCornerRadiusSummary(nodeId)
      : null;

  return {
    pathCornerRadiusSummary,
    pathCornerRadiusStableMax:
      nodeId && !showsPathPointCornerRadius
        ? editor.getPathCornerRadiusStableMax(nodeId)
        : 0,
    pathPointCornerMax:
      nodeId && selectedPathPoint
        ? (editor.getPathPointCornerControl(nodeId, selectedPathPoint)
            ?.maxRadius ?? 0)
        : 0,
    pathPointCornerRadius:
      nodeId && selectedPathPoint
        ? editor.getPathPointCornerRadius(nodeId, selectedPathPoint)
        : 0,
    selectedPathPoint,
    showsPathPointCornerRadius,
  };
};
