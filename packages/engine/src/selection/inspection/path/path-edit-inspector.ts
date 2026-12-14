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
    editor.tools.pathEditing.nodeId,
    editor.tools.pathEditing.point,
    editor.tools.pathEditing.points,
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
    editor.tools.pathEditing.nodeId === nodeId &&
    editor.tools.pathEditing.points.length === 1 &&
    editor.tools.pathEditing.point
      ? editor.tools.pathEditing.point
      : null;
  const showsPathPointCornerRadius = Boolean(
    nodeId &&
    selectedPathPoint &&
    editor.document.paths.corners.canRoundPoint(nodeId, selectedPathPoint)
  );
  const pathCornerRadiusSummary =
    nodeId && !showsPathPointCornerRadius
      ? editor.document.paths.corners.getSummary(nodeId)
      : null;

  return {
    pathCornerRadiusSummary,
    pathCornerRadiusStableMax:
      nodeId && !showsPathPointCornerRadius
        ? editor.document.paths.corners.getStableMax(nodeId)
        : 0,
    pathPointCornerMax:
      nodeId && selectedPathPoint
        ? (editor.document.paths.corners.getPointControl(
            nodeId,
            selectedPathPoint
          )?.maxRadius ?? 0)
        : 0,
    pathPointCornerRadius:
      nodeId && selectedPathPoint
        ? editor.document.paths.corners.getPointRadius(
            nodeId,
            selectedPathPoint
          )
        : 0,
    selectedPathPoint,
    showsPathPointCornerRadius,
  };
};
