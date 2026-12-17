import {
  ROOT_PARENT_ID,
  type NodeDocument,
} from "../../packages/punch-schema/src/index";
import { createBackNodes, createDetailNodes } from "./stress-fixture-aux";
import {
  makeArtboard,
  makePath,
  makePetalPoints,
  makeShape,
  makeGroup,
  transform,
} from "./stress-fixture-helpers";
import { createHeroNodes } from "./stress-fixture-hero";
import { STRESS_IDS } from "./stress-fixture-ids";

export { STRESS_IDS };

const detailX = 1700;
const backY = 1150;

export const createStressDocumentNodes = (): NodeDocument[] => [
  makeArtboard(
    STRESS_IDS.artboards[0],
    "Aurora Atlas",
    1400,
    900,
    0,
    0,
    "#f6f1e8"
  ),
  makeArtboard(
    STRESS_IDS.artboards[1],
    "Color Study",
    1000,
    900,
    detailX,
    0,
    "#111827"
  ),
  makeArtboard(
    STRESS_IDS.artboards[2],
    "Locked Back Label",
    1400,
    650,
    0,
    backY,
    "#e7e5e4",
    true
  ),
  ...createHeroNodes(),
  ...createDetailNodes(detailX),
  ...createBackNodes(backY),
  makeGroup(
    "offboard-group",
    "Off Board Notes",
    ROOT_PARENT_ID,
    transform(-420, 260)
  ),
  makePath({
    color: "#e76f51",
    id: "offboard-path",
    parentId: "offboard-group",
    points: makePetalPoints(3),
    rotation: 42,
    scale: 2,
    x: 0,
    y: 0,
  }),
  makeShape({
    color: "#457b9d",
    height: 160,
    id: "offboard-shape",
    parentId: ROOT_PARENT_ID,
    rotation: -18,
    shape: "polygon",
    width: 220,
    x: 3250,
    y: 250,
  }),
];
