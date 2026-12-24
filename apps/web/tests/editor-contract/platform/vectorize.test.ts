import { expect, test } from "bun:test";
import { traceWindow } from "../../../src/platform/image-tools/image-source";
import { traceOptions } from "../../../src/platform/vectorize/finish";

const resident = {
  width: 1200,
  height: 800,
  x: -100,
  y: -50,
  sourceBounds: { x: 0, y: 0, width: 1000, height: 700 },
  canvas: {} as HTMLCanvasElement,
};

test("traces the current crop from expanded resident pixels, including off-source brush strokes", () => {
  const crop = {
    width: 480,
    height: 300,
    baseWidth: 500,
    baseHeight: 350,
    baseX: 20,
    baseY: -15,
  };
  expect(traceWindow(crop, resident)).toEqual({
    width: 480,
    height: 300,
    frame: { x: -30, y: -40, width: 600, height: 400 },
  });
  expect(traceWindow(crop).frame).toEqual({
    x: 20,
    y: -15,
    width: 500,
    height: 350,
  });
});

test("large traces limit the long side without shifting the cropped artwork", () => {
  expect(
    traceWindow({
      width: 8192,
      height: 4096,
      baseX: -120,
      baseY: 80,
      baseWidth: 9000,
      baseHeight: 3800,
    })
  ).toEqual({
    width: 4096,
    height: 2048,
    frame: { x: -60, y: 40, width: 4500, height: 1900 },
  });
});

test("one-pixel artwork remains a nonempty trace at the size limit", () => {
  expect(traceWindow({ width: 1, height: 16384 })).toEqual({
    width: 1,
    height: 4096,
    frame: { x: 0, y: 0, width: 1, height: 4096 },
  });
});

test("Auto starts in Print and only sends dot settings to Halftone", () => {
  expect(traceOptions({})).toEqual({ finish: "print" });
  const screen = { dotAngle: 0, dotSpacing: 7 };
  expect(traceOptions({ finish: "halftone", ...screen })).toEqual({
    finish: "halftone",
    ...screen,
  });
  for (const finish of ["print", "preserve", "solid", "illustrated"] as const) {
    expect(traceOptions({ finish, ...screen })).toEqual({ finish });
  }
  const settings = { finish: "halftone", ...screen } as const;
  expect(traceOptions({ ...settings, mode: "flat", colors: 8 })).toEqual({
    mode: "flat",
    colors: 8,
    finish: "print",
  });
  expect(traceOptions({ ...settings, mode: "ink", threshold: 0.7 })).toEqual({
    mode: "ink",
    threshold: 0.7,
    finish: "print",
  });
});
