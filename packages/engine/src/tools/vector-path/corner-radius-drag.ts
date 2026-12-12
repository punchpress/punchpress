import type { VectorContourDocument } from "@punchpress/punch-schema";
import {
  setAllVectorPointCornerRadii,
  setVectorPointCornerRadius,
} from "../../nodes/vector/vector-corner-controls";
import type { VectorCornerDragScope, VectorPathPoint } from "./types";

export interface VectorCornerRadiusDragContoursOptions {
  contours: VectorContourDocument[] | null | undefined;
  dragScope: VectorCornerDragScope;
  point: VectorPathPoint | null | undefined;
  radius: number;
  selectedPoints?: readonly VectorPathPoint[];
}

export const getVectorCornerRadiusDragContours = ({
  contours,
  dragScope,
  point,
  radius,
  selectedPoints = [],
}: VectorCornerRadiusDragContoursOptions) => {
  if (!(contours && point)) {
    return null;
  }

  if (dragScope === "all") {
    return setAllVectorPointCornerRadii(contours, radius);
  }

  if (dragScope === "selected" && selectedPoints.length > 0) {
    return setAllVectorPointCornerRadii(contours, radius, [...selectedPoints]);
  }

  return setVectorPointCornerRadius(contours, point, radius);
};
