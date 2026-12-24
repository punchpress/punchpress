import { expect, test } from "bun:test";
import { describeAnalysis } from "../../../src/platform/image-tools/findings";

const map = (count: number) => ({ bounds: null, count, first: null });

const image = (result: object) => ({
  height: 1080,
  kind: "inspect",
  result: {
    components: 2,
    coverage: 0.4254588477366255,
    holes: 1,
    maps: { isolated: map(0), partial: map(2901) },
    support: { "0": { bounds: [120, 100, 780, 930], count: 413_546 } },
    transparentPixels: 561_355,
    ...result,
  },
  width: 900,
});

const pair = (result: object) => ({
  height: 1080,
  kind: "delta",
  result: {
    closed: 0,
    count: 78_502,
    examined: 972_000,
    maps: { extra: map(2196), lost: map(5163), rgb: map(71_143) },
    ...result,
  },
  width: 900,
});

test("one image reads as plain measurements", () => {
  expect(describeAnalysis(image({}))).toEqual({
    lines: [
      "Artwork covers 42.5% of the image.",
      "The artwork fits in 660 × 830 px.",
      "2,901 pixels (0.3%) partly see-through, as in soft edges, glows and shadows.",
      "2 separate pieces and 1 enclosed clear area.",
    ],
    title: "In this image",
  });
  expect(describeAnalysis(image({ transparentPixels: 0 })).lines).toEqual([
    "Every pixel is solid, so there is no transparent background.",
  ]);
  expect(
    describeAnalysis(image({ maps: { isolated: map(1), partial: map(0) } }))
      .lines
  ).toEqual(
    expect.arrayContaining([
      "Every pixel is either solid or clear, with no soft edges.",
      "1 single-pixel speck.",
    ])
  );
});

test("a comparison says what changed and when nothing did", () => {
  expect(describeAnalysis(pair({}))).toEqual({
    lines: [
      "8.1% of the image changed.",
      "5,163 pixels (0.5%) became clearer.",
      "2,196 pixels (0.2%) became more solid.",
      "71,143 pixels (7.3%) changed color but not opacity.",
    ],
    title: "Compared with the original",
  });
  expect(describeAnalysis(pair({ count: 0 })).lines).toEqual([
    "The two images are identical.",
  ]);
});

test("a reply in an unknown shape is refused instead of shown as facts", () => {
  for (const reply of [
    null,
    {},
    { kind: "other", result: {} },
    image({ coverage: "most" }),
    pair({ maps: {} }),
  ])
    expect(() => describeAnalysis(reply)).toThrow("can’t read");
});
