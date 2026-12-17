import { createDefaultVectorContainerNode } from "../../packages/engine/src/index";
import type { NodeDocument } from "../../packages/punch-schema/src/index";
import {
  makeCircleContour,
  makeGroup,
  makeShape,
  makeText,
  makeOrbitPaths,
  transform,
} from "./stress-fixture-helpers";
import { STRESS_IDS } from "./stress-fixture-ids";

export const createDetailNodes = (frameX: number): NodeDocument[] => [
  makeGroup("detail-root", "Detail Study", STRESS_IDS.artboards[1]),
  {
    ...createDefaultVectorContainerNode(),
    id: "detail-constellation",
    name: "Detail Constellation",
    parentId: "detail-root",
    pathComposition: "unite" as const,
    transform: transform(frameX + 500, 420, 7),
  },
  ...makeOrbitPaths("detail-constellation", 64, 150),
  {
    ...makeShape({
      color: "#f4a261",
      height: 260,
      id: "detail-mask-shape",
      opacity: 0.86,
      parentId: "detail-root",
      shape: "ellipse",
      width: 260,
      x: frameX + 500,
      y: 420,
    }),
    vectorMask: {
      contours: [makeCircleContour(110)],
      density: 1,
      enabled: true,
      feather: 5,
      fillRule: "nonzero" as const,
      invert: false,
      linked: true,
      placement: null,
    },
  },
  makeText({
    color: "#f6f1e8",
    fontSize: 44,
    id: "detail-title",
    parentId: "detail-root",
    text: "ORBITAL STUDY",
    warp: { kind: "slant", rise: -90 },
    x: frameX + 500,
    y: 150,
  }),
  makeText({
    color: "#f4a261",
    fontSize: 30,
    id: "detail-circle-text",
    parentId: "detail-root",
    text: "MEASURE / TRACE / REPEAT",
    warp: {
      inverted: false,
      kind: "circle",
      pathPosition: 0,
      radius: 180,
      sweepDeg: 100,
    },
    x: frameX + 500,
    y: 420,
  }),
];

export const createBackNodes = (frameY: number): NodeDocument[] => [
  makeGroup("back-root", "Back Label Artwork", STRESS_IDS.artboards[2]),
  makeShape({
    color: "#264653",
    height: 400,
    id: "back-badge",
    parentId: "back-root",
    shape: "star",
    width: 400,
    x: 300,
    y: frameY + 325,
  }),
  makeText({
    color: "#e7e5e4",
    fontSize: 58,
    id: "back-title",
    parentId: "back-root",
    text: "KEEP LOOKING UP",
    warp: { kind: "none" },
    x: 900,
    y: frameY + 260,
    rotation: -6,
  }),
  makeText({
    color: "#264653",
    fontSize: 26,
    id: "back-caption",
    parentId: "back-root",
    text: "LIMITED FIELD EDITION / 03",
    warp: { kind: "none" },
    x: 900,
    y: frameY + 470,
  }),
];
