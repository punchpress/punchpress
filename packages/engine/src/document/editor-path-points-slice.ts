import type { Editor } from "../editor";
import type { PathEditingPointRef } from "../nodes/node-capabilities-types";
import type { Point } from "../nodes/primitives/geometry-types";
import { moveSelectedPathPointsBy as moveEditorSelectedPathPointsBy } from "./path/editable-path-actions";
import {
  deletePathPoint as deleteEditorPathPoint,
  deletePathPoints as deleteEditorPathPoints,
  deleteVectorPoint as deleteEditorVectorPoint,
  getPathPointType as getEditorPathPointType,
  getVectorPointType as getEditorVectorPointType,
  insertPathPoint as insertEditorPathPoint,
  insertVectorPoint as insertEditorVectorPoint,
  type PathPointInsertTarget,
  setPathPointType as setEditorPathPointType,
  setPathPointTypes as setEditorPathPointTypes,
  setVectorPointType as setEditorVectorPointType,
  setVectorPointTypes as setEditorVectorPointTypes,
} from "./path/path-point-actions";

export interface EditorPathPointsSlice {
  deletePathPoint(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  deletePathPoints(
    nodeId?: string | null,
    points?: PathEditingPointRef[]
  ): boolean;
  deleteVectorPoint(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  getPathPointType(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): "corner" | "smooth" | null;
  getVectorPointType(
    nodeId: string,
    point?: PathEditingPointRef | null
  ): "corner" | "smooth" | null;
  insertPathPoint(
    target: PathPointInsertTarget,
    nodeId?: string | null
  ): boolean;
  insertVectorPoint(
    target: PathPointInsertTarget,
    nodeId?: string | null
  ): boolean;
  moveSelectedPathPointsBy(delta: Point, nodeId?: string | null): boolean;
  setPathPointType(
    pointType: "corner" | "smooth",
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  setVectorPointType(
    pointType: "corner" | "smooth",
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
}

export const editorPathPointsSlice: EditorPathPointsSlice & ThisType<Editor> = {
  deleteVectorPoint(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return deleteEditorVectorPoint(this, resolvedNodeId, resolvedPoint);
  },

  deletePathPoint(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return false;
    }

    return deleteEditorPathPoint(this, resolvedNodeId, resolvedPoint);
  },

  deletePathPoints(nodeId, points) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    const resolvedPoints = points ?? this.pathEditingPoints;
    if (!(resolvedNodeId && resolvedPoints?.length > 0)) {
      return false;
    }

    return deleteEditorPathPoints(this, resolvedNodeId, resolvedPoints);
  },

  getVectorPointType(nodeId, point) {
    return getEditorVectorPointType(
      this,
      nodeId,
      point === undefined ? this.pathEditingPoint : point
    );
  },

  getPathPointType(nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
    if (!(resolvedNodeId && resolvedPoint)) {
      return null;
    }

    return getEditorPathPointType(this, resolvedNodeId, resolvedPoint);
  },

  setVectorPointType(pointType, nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
    if (resolvedPoint) {
      return setEditorVectorPointType(
        this,
        resolvedNodeId,
        resolvedPoint,
        pointType
      );
    }

    if (this.pathEditingPoints.length === 0) {
      return false;
    }

    return setEditorVectorPointTypes(
      this,
      resolvedNodeId,
      this.pathEditingPoints,
      pointType
    );
  },

  setPathPointType(pointType, nodeId, point) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
    if (resolvedPoint) {
      return setEditorPathPointType(
        this,
        resolvedNodeId,
        resolvedPoint,
        pointType
      );
    }

    if (this.pathEditingPoints.length === 0) {
      return false;
    }

    return setEditorPathPointTypes(
      this,
      resolvedNodeId,
      this.pathEditingPoints,
      pointType
    );
  },

  insertVectorPoint(target, nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return insertEditorVectorPoint(this, resolvedNodeId, target);
  },

  insertPathPoint(target, nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    if (!resolvedNodeId) {
      return false;
    }

    return insertEditorPathPoint(this, resolvedNodeId, target);
  },

  moveSelectedPathPointsBy(delta, nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? this.pathEditingNodeId : nodeId;
    if (!(resolvedNodeId && delta)) {
      return false;
    }

    return moveEditorSelectedPathPointsBy(this, resolvedNodeId, delta);
  },
};
