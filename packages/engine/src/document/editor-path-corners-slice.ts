import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { PathEditingPointRef } from "../nodes/node-capabilities-types";
import {
  canRoundPathPoint as canEditorRoundPathPoint,
  getPathCornerRadiusStableMax as getEditorPathCornerRadiusStableMax,
  getPathCornerRadiusSummary as getEditorPathCornerRadiusSummary,
  getPathPointCornerControl as getEditorPathPointCornerControl,
  getPathPointCornerRadius as getEditorPathPointCornerRadius,
  setPathCornerRadius as setEditorPathCornerRadius,
  setPathPointCornerRadius as setEditorPathPointCornerRadius,
} from "./path/path-corner-actions";
import {
  canCloseVectorPathContour as canEditorCloseVectorPathContour,
  canJoinVectorPathEndpoints as canEditorJoinVectorPathEndpoints,
  canSplitVectorPath as canEditorSplitVectorPath,
  closeVectorPathContour as closeEditorVectorPathContour,
  joinVectorPathEndpoints as joinEditorVectorPathEndpoints,
  splitVectorPath as splitEditorVectorPath,
} from "./path/path-topology-actions";

export interface EditorPathCornersSlice {
  canClosePathContour(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  canJoinPathEndpoints(
    nodeId?: string | null,
    points?: PathEditingPointRef[]
  ): boolean;
  canRoundPathPoint(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  canSplitPath(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  closePathContour(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
  getPathCornerRadiusStableMax(nodeId?: string | null): number;
  getPathCornerRadiusSummary(nodeId?: string | null): {
    eligibleCount: number;
    isMixed: boolean;
    max: number;
    value: number | null;
  } | null;
  getPathPointCornerControl(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): { currentRadius: number; maxRadius: number } | null;
  getPathPointCornerRadius(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): number;
  joinPathEndpoints(
    nodeId?: string | null,
    points?: PathEditingPointRef[]
  ): boolean;
  setPathCornerRadius(
    cornerRadius: number,
    nodeId?: string | null,
    sourceNode?: NodeDocument | null
  ): boolean;
  setPathPointCornerRadius(
    cornerRadius: number,
    nodeId?: string | null,
    point?: PathEditingPointRef | null,
    sourceNode?: NodeDocument | null
  ): boolean;
  splitPath(
    nodeId?: string | null,
    point?: PathEditingPointRef | null
  ): boolean;
}

export const editorPathCornersSlice: EditorPathCornersSlice & ThisType<Editor> =
  {
    canRoundPathPoint(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
      if (!(resolvedNodeId && resolvedPoint)) {
        return false;
      }

      return canEditorRoundPathPoint(this, resolvedNodeId, resolvedPoint);
    },

    getPathPointCornerRadius(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
      if (!(resolvedNodeId && resolvedPoint)) {
        return 0;
      }

      return getEditorPathPointCornerRadius(
        this,
        resolvedNodeId,
        resolvedPoint
      );
    },

    getPathPointCornerControl(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
      if (!(resolvedNodeId && resolvedPoint)) {
        return null;
      }

      return getEditorPathPointCornerControl(
        this,
        resolvedNodeId,
        resolvedPoint
      );
    },

    getPathCornerRadiusSummary(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      if (!resolvedNodeId) {
        return null;
      }

      return getEditorPathCornerRadiusSummary(this, resolvedNodeId);
    },

    getPathCornerRadiusStableMax(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      if (!resolvedNodeId) {
        return 0;
      }

      return getEditorPathCornerRadiusStableMax(this, resolvedNodeId);
    },

    setPathPointCornerRadius(cornerRadius, nodeId, point, sourceNode = null) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
      if (!(resolvedNodeId && resolvedPoint)) {
        return false;
      }

      return setEditorPathPointCornerRadius(
        this,
        resolvedNodeId,
        resolvedPoint,
        cornerRadius,
        sourceNode
      );
    },

    setPathCornerRadius(cornerRadius, nodeId, sourceNode = null) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      if (!resolvedNodeId) {
        return false;
      }

      return setEditorPathCornerRadius(
        this,
        resolvedNodeId,
        cornerRadius,
        sourceNode
      );
    },

    canSplitPath(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
      if (!(resolvedNodeId && resolvedPoint)) {
        return false;
      }

      return canEditorSplitVectorPath(
        this.getNode(resolvedNodeId),
        resolvedPoint
      );
    },

    splitPath(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoint = point === undefined ? this.pathEditingPoint : point;
      if (!(resolvedNodeId && resolvedPoint)) {
        return false;
      }

      return splitEditorVectorPath(this, resolvedNodeId, resolvedPoint);
    },

    canJoinPathEndpoints(nodeId, points) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoints = points ?? this.pathEditingPoints;
      if (!(resolvedNodeId && resolvedPoints?.length > 0)) {
        return false;
      }

      return canEditorJoinVectorPathEndpoints(
        this.getNode(resolvedNodeId),
        resolvedPoints
      );
    },

    joinPathEndpoints(nodeId, points) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      const resolvedPoints = points ?? this.pathEditingPoints;
      if (!(resolvedNodeId && resolvedPoints?.length > 0)) {
        return false;
      }

      return joinEditorVectorPathEndpoints(
        this,
        resolvedNodeId,
        resolvedPoints
      );
    },

    canClosePathContour(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      if (!resolvedNodeId) {
        return false;
      }

      return canEditorCloseVectorPathContour(
        this.getNode(resolvedNodeId),
        point === undefined ? this.pathEditingPoint : point
      );
    },

    closePathContour(nodeId, point) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      if (!resolvedNodeId) {
        return false;
      }

      return closeEditorVectorPathContour(
        this,
        resolvedNodeId,
        point === undefined ? this.pathEditingPoint : point
      );
    },
  };
