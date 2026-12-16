import { expectCheck, expectClose, type CheckRecord } from "./actions";

export interface PenContourObservation {
  afterPathIds: readonly string[];
  beforePathIds: readonly string[];
  contour: {
    closed: boolean;
    contourCount: number;
    segmentCount: number;
  } | null;
  pathEditingNodeId: string | null;
}

export const assertPenContour = (
  checks: CheckRecord[],
  observation: PenContourObservation
) => {
  const newPathIds = observation.afterPathIds.filter(
    (id) => !observation.beforePathIds.includes(id)
  );
  expectCheck(checks, "Pen creates exactly one new path", newPathIds.length, 1);
  expectCheck(
    checks,
    "Pen increases the path count by one",
    observation.afterPathIds.length,
    observation.beforePathIds.length + 1
  );
  expectCheck(
    checks,
    "Pen edits exactly the newly drawn path",
    observation.pathEditingNodeId,
    newPathIds,
    (actual, expected) =>
      typeof actual === "string" &&
      Array.isArray(expected) &&
      expected.includes(actual)
  );
  expectCheck(
    checks,
    "Pen creates one three-anchor closed contour",
    observation.contour,
    { closed: true, contourCount: 1, segmentCount: 3 }
  );
  return newPathIds[0] || null;
};

export interface NodePosition {
  x: number;
  y: number;
}

export interface AltDuplicateObservation {
  afterNodeIds: readonly string[];
  beforeNodeIds: readonly string[];
  duplicateContent: unknown;
  duplicatePosition: NodePosition | null;
  expectedDelta: NodePosition;
  selectedNodeId: string | null;
  selectedNodeIds: readonly string[];
  sourceContentAfter: unknown;
  sourceContentBefore: unknown;
  sourceId: string;
  sourcePositionAfter: NodePosition;
  sourcePositionBefore: NodePosition;
}

export const assertAltDuplicate = (
  checks: CheckRecord[],
  observation: AltDuplicateObservation
) => {
  const newNodeIds = observation.afterNodeIds.filter(
    (id) => !observation.beforeNodeIds.includes(id)
  );
  expectCheck(
    checks,
    "Alt drag creates exactly one new node",
    newNodeIds.length,
    1
  );
  expectCheck(
    checks,
    "Alt drag increases the node count by one",
    observation.afterNodeIds.length,
    observation.beforeNodeIds.length + 1
  );
  expectCheck(
    checks,
    "Alt drag selects exactly the new duplicate",
    {
      primaryId: observation.selectedNodeId,
      ids: observation.selectedNodeIds,
    },
    {
      primaryId: newNodeIds[0] || null,
      ids: newNodeIds,
    }
  );
  expectCheck(
    checks,
    "Alt drag leaves the source content intact",
    observation.sourceContentAfter,
    observation.sourceContentBefore
  );
  expectClose(
    checks,
    "Alt drag leaves the source position intact on x",
    observation.sourcePositionAfter.x,
    observation.sourcePositionBefore.x,
    1
  );
  expectClose(
    checks,
    "Alt drag leaves the source position intact on y",
    observation.sourcePositionAfter.y,
    observation.sourcePositionBefore.y,
    1
  );
  expectCheck(
    checks,
    "Alt drag preserves duplicate content",
    observation.duplicateContent,
    observation.sourceContentBefore
  );
  if (!observation.duplicatePosition) {
    expectCheck(checks, "Alt drag reports the duplicate position", null, true);
    return;
  }
  expectClose(
    checks,
    "Alt drag moves the duplicate on x",
    observation.duplicatePosition.x - observation.sourcePositionBefore.x,
    observation.expectedDelta.x
  );
  expectClose(
    checks,
    "Alt drag moves the duplicate on y",
    observation.duplicatePosition.y - observation.sourcePositionBefore.y,
    observation.expectedDelta.y
  );
};

export interface SaveMoveObservation {
  before: NodePosition;
  dirtyBeforeSave: boolean;
  after: NodePosition;
}

export const assertSaveMove = (
  checks: CheckRecord[],
  observation: SaveMoveObservation
) => {
  expectCheck(
    checks,
    "Save target x changes before Save",
    Math.abs(observation.after.x - observation.before.x) > 1,
    true
  );
  expectCheck(
    checks,
    "Save target y changes before Save",
    Math.abs(observation.after.y - observation.before.y) > 1,
    true
  );
  expectCheck(
    checks,
    "Save target is dirty before Save",
    observation.dirtyBeforeSave,
    true
  );
};
