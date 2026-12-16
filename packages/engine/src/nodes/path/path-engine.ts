import type { PathNodeDocument } from "@punchpress/punch-schema";
import { getPaintHitStyle } from "../../appearance";
import { withNodeGeometryBehavior } from "../primitives/node-geometry";
import { buildVectorNodeGeometry } from "../vector/vector-engine";
import { getPathNodeContours } from "./path-contours";

export const buildPathNodeGeometry = (
  node: PathNodeDocument,
  inflateForStroke = true
) => {
  const contours = getPathNodeContours(node);
  const hasClosedContour = contours.some((contour) => contour.closed);
  const paintHitStyle = inflateForStroke
    ? getPaintHitStyle(node, hasClosedContour)
    : {
        fill: "paint",
        insideReach: 0,
        outsideReach: 0,
        paints: true,
        stroke: null,
      };
  const geometry = buildVectorNodeGeometry({
    ...node,
    contours: contours.map((contour) => {
      return {
        ...contour,
        ...paintHitStyle,
        fillRule: node.fillRule,
      };
    }),
  });

  if (!geometry) {
    return null;
  }

  if (geometry.paths.length <= 1) {
    return geometry;
  }

  const [firstPath] = geometry.paths;
  const [firstRegion] = geometry.hitRegions;

  return withNodeGeometryBehavior({
    ...geometry,
    hitRegions: firstRegion
      ? [
          {
            ...firstRegion,
            contours: geometry.hitRegions.flatMap((region) => region.contours),
          },
        ]
      : [],
    paths: [
      {
        ...firstPath,
        closed: contours.every((contour) => contour.closed),
        d: geometry.paths.map((path) => path.d).join(" "),
        hasClosedContour,
      },
    ],
  });
};
