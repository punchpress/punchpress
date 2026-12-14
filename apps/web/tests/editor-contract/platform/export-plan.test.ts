import { expect, test } from "bun:test";
import {
  originalRow,
  planExports,
  validDpi,
} from "../../../src/platform/export-plan";
import { applyPreset } from "../../../src/platform/export-presets";
import { switchUnits } from "../../../src/platform/export-size";

const wide = { width: 4500, height: 3600 };
const tall = { width: 600, height: 900 };
const frames = [wide, tall].map((size, index) => ({
  ids: [String(index)],
  name: index === 0 ? "Front/Back" : "front:back",
  size,
  hasBackground: false,
}));

test("batch presets fit each frame independently even after switching percentages to pixels", () => {
  const files = planExports(
    frames,
    wide,
    [
      { ...originalRow, draft: applyPreset(wide, 1000), suffix: "-proof" },
      {
        id: 2,
        draft: switchUnits(wide, applyPreset(wide, { percent: 50 }), "px"),
        suffix: "-half",
      },
    ],
    "png"
  );
  expect(
    files?.map(({ width, height, fileName }) => [width, height, fileName])
  ).toEqual([
    [1000, 800, "Front-Back-proof.png"],
    [2250, 1800, "Front-Back-half.png"],
    [667, 1000, "front-back-proof (2).png"],
    [300, 450, "front-back-half (2).png"],
  ]);
});

test("a bad raster size blocks the whole batch but vector export keeps native bounds", () => {
  const rows = [
    originalRow,
    { id: 2, draft: applyPreset(wide, { percent: 500 }), suffix: "-5x" },
  ];
  expect(planExports(frames, wide, rows, "jpg")).toBeNull();
  expect(
    planExports(frames, wide, rows, "svg")?.map(({ width, height }) => ({
      width,
      height,
    }))
  ).toEqual([wide, tall]);
});

test("resolution accepts only positive whole JFIF densities", () => {
  expect(["", "0", "72.5", "-1", "65536", "3e2"].some(validDpi)).toBe(false);
  expect(["1", "300", "65535"].every(validDpi)).toBe(true);
});
