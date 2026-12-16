import { encodePngDataUrl } from "../../apps/web/tests/e2e/helpers/png";
import {
  createDefaultImageNode,
  createDefaultNode,
  createDefaultPathNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "../../packages/engine/src/index";
import type {
  NodeDocument,
  VectorContourDocument,
} from "../../packages/punch-schema/src/index";

export const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };
export const FONT = {
  family: "Source Sans Pro",
  fullName: "Source Sans Pro",
  postscriptName: "SourceSansPro-Regular",
  style: "Regular",
};
export const PALETTE = ["#e76f51", "#f4a261", "#2a9d8f", "#457b9d", "#264653"];

export const transform = (x: number, y: number, rotation = 0, scale = 1) => ({
  rotation,
  scaleX: scale,
  scaleY: scale,
  x,
  y,
});

export const makePath = ({
  color,
  id,
  opacity = 1,
  parentId,
  points,
  rotation = 0,
  scale = 1,
  x,
  y,
}: {
  color: string;
  id: string;
  opacity?: number;
  parentId: string;
  points: readonly [number, number][];
  rotation?: number;
  scale?: number;
  x: number;
  y: number;
}) => {
  const node = createDefaultPathNode(parentId);
  return {
    ...node,
    appearance: createSolidAppearance({
      fill: color,
      stroke: "#17212b",
      strokeWidth: 2,
    }),
    contours: [
      {
        closed: true,
        segments: points.map(([pointX, pointY]) => ({
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: pointX, y: pointY },
          pointType: "corner" as const,
        })),
      },
    ],
    id,
    opacity,
    parentId,
    transform: transform(x, y, rotation, scale),
  };
};

export const makeGroup = (
  id: string,
  name: string,
  parentId: string,
  nextTransform = IDENTITY,
  opacity = 1
) => ({
  id,
  name,
  opacity,
  parentId,
  transform: nextTransform,
  type: "group" as const,
  visible: true,
});

export const makeShape = ({
  color,
  height,
  id,
  opacity = 1,
  parentId,
  rotation = 0,
  shape = "ellipse" as const,
  width,
  x,
  y,
}: {
  color: string;
  height: number;
  id: string;
  opacity?: number;
  parentId: string;
  rotation?: number;
  shape?: "ellipse" | "polygon" | "star";
  width: number;
  x: number;
  y: number;
}) => {
  const node = createDefaultShapeNode(shape);
  return {
    ...node,
    appearance: createSolidAppearance({
      fill: color,
      stroke: "#17212b",
      strokeWidth: 3,
    }),
    height,
    id,
    opacity,
    parentId,
    transform: transform(x, y, rotation),
    width,
  };
};

export const makeImage = ({
  height,
  id,
  name,
  parentId,
  src,
  transform: nextTransform,
  width,
  ...extra
}: {
  height: number;
  id: string;
  name: string;
  parentId: string;
  src: string;
  transform: ReturnType<typeof transform>;
  width: number;
  [key: string]: unknown;
}) => {
  const node = createDefaultImageNode({ height, name, src, width });
  return {
    ...node,
    ...extra,
    assetId: `asset:${id}`,
    height,
    id,
    name,
    parentId,
    src,
    transform: nextTransform,
    width,
  };
};

export const makeText = ({
  color,
  fontSize,
  id,
  parentId,
  rotation = 0,
  text,
  warp,
  x,
  y,
}: {
  color: string;
  fontSize: number;
  id: string;
  parentId: string;
  rotation?: number;
  text: string;
  warp: Extract<NodeDocument, { type: "text" }>["warp"];
  x: number;
  y: number;
}) => {
  const node = createDefaultNode(FONT);
  return {
    ...node,
    appearance: createSolidAppearance({ fill: color }),
    font: FONT,
    fontSize,
    id,
    parentId,
    text,
    transform: transform(x, y, rotation),
    warp,
  };
};

export const makePetalPoints = (index: number): readonly [number, number][] => {
  const lean = (index % 5) * 2;
  return [
    [-8 - lean, -34],
    [18, -16 - lean],
    [24 + lean, 14],
    [0, 34 + lean],
    [-24, 14],
    [-18, -16 - lean],
  ];
};

export const makeOrbitPaths = (
  parentId: string,
  count: number,
  radius: number
) =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    const distance = radius + Math.sin(index * 0.43) * 38;
    return makePath({
      color: PALETTE[index % PALETTE.length],
      id: `${parentId}-path-${index + 1}`,
      opacity: 0.42 + (index % 4) * 0.12,
      parentId,
      points: makePetalPoints(index),
      rotation: (angle * 180) / Math.PI + 90,
      scale: 0.75 + (index % 3) * 0.12,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
    });
  });

export const makeCircleContour = (radius: number): VectorContourDocument => {
  const kappa = radius * 0.5523;
  const points = [
    [radius, 0, 0, kappa, 0, -kappa],
    [0, radius, kappa, 0, -kappa, 0],
    [-radius, 0, 0, -kappa, 0, kappa],
    [0, -radius, -kappa, 0, kappa, 0],
  ];
  return {
    closed: true,
    segments: points.map(([x, y, inX, inY, outX, outY]) => ({
      handleIn: { x: inX, y: inY },
      handleOut: { x: outX, y: outY },
      point: { x, y },
      pointType: "smooth" as const,
    })),
  };
};

export const makeArtboard = (
  id: string,
  name: string,
  width: number,
  height: number,
  x: number,
  y: number,
  background: string | null,
  locked = false
) => ({
  background,
  height,
  id,
  locked,
  name,
  opacity: 1,
  parentId: "root",
  transform: transform(x, y),
  type: "artboard" as const,
  visible: true,
  width,
});

export const makeImageSource = (width: number, height: number) =>
  encodePngDataUrl(width, height, (x, y) => {
    const wave = Math.sin(x * 0.16) * 22 + Math.cos(y * 0.12) * 18;
    return [
      Math.max(0, Math.min(255, 55 + x + wave)),
      Math.max(0, Math.min(255, 105 + y * 0.6)),
      Math.max(0, Math.min(255, 165 + wave)),
      255,
    ];
  });

export const makeMaskSource = () =>
  encodePngDataUrl(96, 72, (x, y) => {
    const dx = x - 48;
    const dy = y - 36;
    const alpha = Math.hypot(dx / 44, dy / 30) < 1 ? 255 : 0;
    return [0, 0, 0, alpha];
  });
