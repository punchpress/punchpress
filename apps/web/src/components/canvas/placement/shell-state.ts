import type { Editor } from "@punchpress/engine";

export interface NodeShellState {
  composited: boolean;
  height: number;
  transform: string;
  transformOrigin: string;
  width: number;
  x: number;
  y: number;
}

export interface PlacementElements {
  shellElement: HTMLElement;
  transformElement: HTMLElement;
}

export const getNodeShellState = (
  editor: Editor,
  nodeId: string
): NodeShellState | null => {
  const node = editor.nodes.get(nodeId);
  const frame =
    (editor.tools.textEditing.nodeId === nodeId &&
      editor.tools.textEditing.renderFrame) ||
    editor.nodes.getRenderFrame(nodeId);

  if (!(frame?.bounds && node)) {
    return null;
  }

  const writableBounds = editor.raster.getWritableBounds(nodeId);
  const nodeTransformX = "transform" in node ? (node.transform?.x ?? 0) : 0;
  const nodeTransformY = "transform" in node ? (node.transform?.y ?? 0) : 0;
  const nodeWidth =
    "width" in node && typeof node.width === "number" ? node.width : 0;
  const nodeHeight =
    "height" in node && typeof node.height === "number" ? node.height : 0;
  const bounds = writableBounds
    ? {
        height: writableBounds.height,
        minX: nodeTransformX + writableBounds.x,
        minY: nodeTransformY + writableBounds.y,
        width: writableBounds.width,
      }
    : frame.bounds;
  const transformOrigin = writableBounds
    ? `${nodeWidth / 2 - writableBounds.x}px ${
        nodeHeight / 2 - writableBounds.y
      }px`
    : "center center";

  return {
    composited: hasOwnActiveEffects(node),
    height: Math.max(1, bounds.height),
    transform: frame.transform || "",
    transformOrigin,
    width: Math.max(1, bounds.width),
    x: bounds.minX,
    y: bounds.minY,
  };
};

export const getShellKey = (shellState: NodeShellState | null) => {
  if (!shellState) {
    return "null";
  }

  return [
    shellState.width,
    shellState.height,
    shellState.x,
    shellState.y,
    shellState.transform,
    shellState.transformOrigin,
    shellState.composited,
  ].join(":");
};

export const getPlacementElements = (
  editor: Editor,
  nodeId: string
): PlacementElements | null => {
  const transformElement = editor.nodes.getElement(nodeId);

  if (!transformElement) {
    return null;
  }

  const shellElement =
    transformElement.parentElement instanceof HTMLElement &&
    transformElement.parentElement.dataset.nodeShell === "true"
      ? transformElement.parentElement
      : transformElement;

  return {
    shellElement,
    transformElement,
  };
};

export const applyNodeShellState = (
  { shellElement, transformElement }: PlacementElements,
  shellState: NodeShellState | null
) => {
  shellElement.style.transformOrigin = "";
  shellElement.style.willChange = "";

  if (!shellState) {
    shellElement.style.width = "0px";
    shellElement.style.height = "0px";
    shellElement.style.transform = "translate(0px, 0px)";
    transformElement.style.transform = "";
    transformElement.style.transformOrigin = "";
    return;
  }

  const { x, y } = shellState;

  shellElement.style.width = `${shellState.width}px`;
  shellElement.style.height = `${shellState.height}px`;
  shellElement.style.transform = shellState.composited
    ? `translate3d(${x}px, ${y}px, 0)`
    : `translate(${x}px, ${y}px)`;
  transformElement.style.transform = shellState.transform || "";
  transformElement.style.transformOrigin = shellState.transformOrigin;
};

const hasOwnActiveEffects = (
  node: NonNullable<ReturnType<Editor["nodes"]["get"]>>
) => {
  return Boolean(
    node.type !== "group" &&
    "effects" in node &&
    node.effects?.some((effect) => effect.enabled && effect.opacity > 0)
  );
};
