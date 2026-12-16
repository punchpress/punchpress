import { isDeepStrictEqual } from "node:util";
import type { Page } from "@playwright/test";
import { findEmptyCanvasPoint } from "../../apps/web/tests/e2e/helpers/canvas";
import {
  dragNodeBy,
  getNodeSnapshot,
} from "../../apps/web/tests/e2e/helpers/editor";

export interface CheckRecord {
  actual: unknown;
  expected: unknown;
  label: string;
  pass: boolean;
}

export class ScenarioCheckError extends Error {
  readonly check: CheckRecord;

  constructor(check: CheckRecord, cause?: unknown) {
    super(
      `${check.label}: expected ${JSON.stringify(check.expected)}, received ${JSON.stringify(check.actual)}`,
      cause ? { cause } : undefined
    );
    this.check = check;
    this.name = "ScenarioCheckError";
  }
}

export interface ScenarioNodeState {
  id: string;
  parentId: string;
  rotation: number;
  type: string;
  visible: boolean;
  x: number;
  y: number;
}

export interface ScenarioEditorState {
  activeTool: string;
  canUndo: boolean;
  editingNodeId: string | null;
  nodes: ScenarioNodeState[];
  pathEditingNodeId: string | null;
  selectedNodeId: string | null;
  selectedNodeIds: string[];
  zoom: number;
}

export interface ScenarioNodeInspection {
  content: {
    appearance: unknown;
    height: number | null;
    opacity: number;
    parentId: string;
    rotation: number;
    shape: string | null;
    type: string;
    visible: boolean;
    width: number | null;
  };
  position: { x: number; y: number };
}

export const getScenarioState = (page: Page): Promise<ScenarioEditorState> =>
  page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const dump = editor?.getDebugDump();
    return {
      activeTool: dump?.tool || "pointer",
      canUndo: Boolean(editor?.history.canUndo),
      editingNodeId: dump?.editing?.nodeId || null,
      nodes:
        editor?.nodes.all.map((node) => ({
          id: node.id,
          parentId: node.parentId || "",
          rotation: node.transform?.rotation || 0,
          type: node.type,
          visible: node.visible !== false,
          x: node.transform?.x || 0,
          y: node.transform?.y || 0,
        })) || [],
      pathEditingNodeId: dump?.editing?.pathNodeId || null,
      selectedNodeId: dump?.selection?.primaryId || null,
      selectedNodeIds: dump?.selection?.ids || [],
      zoom: dump?.viewport?.zoom || 1,
    };
  });

export const getNodeInspection = (
  page: Page,
  nodeId: string
): Promise<ScenarioNodeInspection | null> =>
  page.evaluate((id) => {
    const node = window.__PUNCHPRESS_EDITOR__?.nodes.get(id);
    if (!node) {
      return null;
    }

    return {
      content: {
        appearance: "appearance" in node ? node.appearance : null,
        height: "height" in node ? node.height : null,
        opacity: node.opacity,
        parentId: node.parentId,
        rotation: node.transform?.rotation || 0,
        shape: node.type === "shape" ? node.shape : null,
        type: node.type,
        visible: node.visible !== false,
        width: "width" in node ? node.width : null,
      },
      position: {
        x: node.transform?.x || 0,
        y: node.transform?.y || 0,
      },
    };
  }, nodeId);

export const expectCheck = (
  checks: CheckRecord[],
  label: string,
  actual: unknown,
  expected: unknown,
  compare: (received: unknown, wanted: unknown) => boolean = isDeepStrictEqual
) => {
  const check = {
    actual,
    expected,
    label,
    pass: compare(actual, expected),
  };
  checks.push(check);
  if (!check.pass) {
    throw new ScenarioCheckError(check);
  }
};

export const expectClose = (
  checks: CheckRecord[],
  label: string,
  actual: number,
  expected: number,
  tolerance = 3
) => {
  expectCheck(
    checks,
    label,
    actual,
    expected,
    (received, wanted) =>
      typeof received === "number" &&
      typeof wanted === "number" &&
      Math.abs(received - wanted) <= tolerance
  );
};

export const dragAndReadNode = async (
  page: Page,
  nodeId: string,
  delta: { x: number; y: number },
  options?: { altKey?: boolean }
) => {
  const before = await getNodeSnapshot(page, nodeId);
  await dragNodeBy(page, nodeId, delta, options);
  const after = await getNodeSnapshot(page, nodeId);
  return { after, before };
};

export const nodeIdsByType = (state: ScenarioEditorState, type: string) =>
  state.nodes.filter((node) => node.type === type).map((node) => node.id);

export { findEmptyCanvasPoint };
