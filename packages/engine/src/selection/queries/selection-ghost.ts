import type {
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  NodeFrame,
  NodeRenderGeometry,
} from "../../nodes/node-capabilities-types";
import type {
  Bounds,
  Point,
  TransformFrame,
} from "../../nodes/primitives/geometry-types";
import { format } from "../../nodes/primitives/math";
import {
  getNodeWorldTransform,
  getWorldPointFromTransformFrame,
  rotatePointAround,
} from "../../nodes/primitives/rotation";

interface FrameWithBounds {
  bounds: Bounds;
  transform: string | undefined;
}

const getFrameRotationDegrees = (frame: NodeFrame | null | undefined) => {
  const match =
    typeof frame?.transform === "string"
      ? frame.transform.match(/^rotate\((-?\d+(?:\.\d+)?)deg\)$/)
      : null;

  return match ? Number.parseFloat(match[1]) : 0;
};

const getFrameCenter = (frame: FrameWithBounds): Point => {
  return {
    x: frame.bounds.minX + frame.bounds.width / 2,
    y: frame.bounds.minY + frame.bounds.height / 2,
  };
};

const buildVectorChildGhostTransform = ({
  childFrame,
  frame,
  parentFrame,
}: {
  childFrame: TransformFrame;
  frame: FrameWithBounds;
  parentFrame: TransformFrame;
}) => {
  const rotation = getFrameRotationDegrees(frame);
  const frameCenter = getFrameCenter(frame);
  const toOverlayPoint = (point: Point): Point => {
    const childPoint = getWorldPointFromTransformFrame(childFrame, point);
    const worldPoint = getWorldPointFromTransformFrame(parentFrame, childPoint);
    const unrotatedPoint = rotatePointAround(
      worldPoint,
      frameCenter,
      -rotation
    );

    return {
      x: unrotatedPoint.x - frame.bounds.minX,
      y: unrotatedPoint.y - frame.bounds.minY,
    };
  };
  const origin = toOverlayPoint({ x: 0, y: 0 });
  const xAxis = toOverlayPoint({ x: 1, y: 0 });
  const yAxis = toOverlayPoint({ x: 0, y: 1 });
  const a = xAxis.x - origin.x;
  const b = xAxis.y - origin.y;
  const c = yAxis.x - origin.x;
  const d = yAxis.y - origin.y;

  return `matrix(${format(a)} ${format(b)} ${format(c)} ${format(d)} ${format(origin.x)} ${format(origin.y)})`;
};

const getVectorChildSelectionGhostPreview = ({
  editor,
  geometry,
  node,
  parentNode,
}: {
  editor: Editor;
  geometry: NodeRenderGeometry;
  node: PathNodeDocument;
  parentNode: VectorNodeDocument;
}) => {
  const parentGeometry = editor.getNodeRenderGeometry(parentNode.id);
  const frame = editor.getNodeTransformFrame(node.id);

  if (!(parentGeometry?.bbox && frame?.bounds)) {
    return null;
  }

  const childFrame = getNodeWorldTransform(node, geometry.bbox);
  const parentFrame = getNodeWorldTransform(parentNode, parentGeometry.bbox);
  const transform = buildVectorChildGhostTransform({
    childFrame,
    frame: { bounds: frame.bounds, transform: frame.transform },
    parentFrame,
  });

  return {
    bbox: {
      height: frame.bounds.height,
      maxX: frame.bounds.width,
      maxY: frame.bounds.height,
      minX: 0,
      minY: 0,
      width: frame.bounds.width,
    },
    nodeId: node.id,
    paths: geometry.paths.map((path) => ({
      ...path,
      transform,
    })),
  };
};

export const getSelectionGhostPreview = (editor: Editor, nodeId: string) => {
  const node = editor.getNode(nodeId);
  const parentNode = node?.parentId ? editor.getNode(node.parentId) : null;

  if (!(node?.type === "path" && parentNode?.type === "vector")) {
    return null;
  }

  const geometry = editor.getNodeRenderGeometry(nodeId);

  if (!(geometry?.bbox && geometry.paths?.length)) {
    return null;
  }

  const vectorChildGhost = getVectorChildSelectionGhostPreview({
    editor,
    geometry,
    node,
    parentNode,
  });

  if (vectorChildGhost) {
    return vectorChildGhost;
  }

  return {
    bbox: geometry.bbox,
    nodeId,
    paths: geometry.paths,
  };
};
