import { expect, test } from "bun:test";
import { IMAGE_UPLOAD_LIMIT_BYTES as limit } from "@punchpress/desktop-ipc";
import { createDefaultImageNode } from "@punchpress/engine";
import { limitAlpha } from "../../../src/platform/image-tools/cutout";
import { hasSamePicture } from "../../../src/platform/image-tools/image-job";
import {
  nativeSize,
  snapEdges,
} from "../../../src/platform/image-tools/image-source";
import {
  firstUpload,
  smallerUpload,
} from "../../../src/platform/image-tools/upload";

test("a scaled-down print image is sent at its own pixel size, crop included", () => {
  const placed = { baseHeight: 1080, baseWidth: 900, height: 1080, width: 900 };
  const pixels = { height: 5400, width: 4500 };
  expect(nativeSize(placed, pixels)).toEqual(pixels);
  expect(nativeSize({ ...placed, height: 540, width: 300 }, pixels)).toEqual({
    height: 2700,
    width: 1500,
  });
});

test("uploads shrink only when they pass the size limit", () => {
  const size = { height: 4000, width: 4000 };
  const print = { height: 5400, width: 4500 };
  expect(firstUpload(print)).toEqual(print);
  expect(firstUpload({ height: 10_000, width: 10_000 })).toEqual({
    height: 5000,
    width: 5000,
  });
  expect(smallerUpload(size, limit)).toBeNull();
  expect(smallerUpload(size, limit * 4)).toEqual({ height: 1900, width: 1900 });
});

test("a crop that lands just inside the edge does not add a see-through border", () => {
  const source = { height: 80, width: 100 };
  const frame = { height: 79.6, width: 140.2, x: 0.4, y: -0.3 };
  expect(snapEdges({ ...source, frame }).frame).toEqual({
    height: 80,
    width: 140.6,
    x: 0,
    y: 0,
  });
  const inset = { height: 40, width: 50, x: 20, y: 10 };
  expect(snapEdges({ ...source, frame: inset }).frame).toEqual(inset);
});

test("a matte removes pixels without making transparent art more solid", () => {
  const pixels = new Uint8ClampedArray([
    9, 8, 7, 255, 6, 5, 4, 90, 3, 2, 1, 90,
  ]);
  const matte = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 40]);
  limitAlpha(pixels, matte);
  expect([...pixels]).toEqual([9, 8, 7, 0, 6, 5, 4, 90, 3, 2, 1, 40]);
});

test("moving or renaming an image keeps a result valid, new pixels or size do not", () => {
  const image = createDefaultImageNode({ src: "data:,a" });
  const moved = {
    ...image,
    name: "Moved",
    transform: { ...image.transform, x: 1 },
  };
  expect(hasSamePicture(image, moved)).toBe(true);
  expect(hasSamePicture(image, { ...image, src: "data:,b" })).toBe(false);
  expect(hasSamePicture(image, { ...image, width: 3 })).toBe(false);
  expect(hasSamePicture(image, null)).toBe(false);
});
