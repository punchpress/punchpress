import { expect, test } from "bun:test";
import { prepareHostedColors } from "../src/platform/vectorize/paint";

test("hosted recoloring preserves ink identities, alpha, gradients and the initial trace", () => {
  const source = {
    svg: '<svg><path fill="#112233" fill-opacity="0.5" d="M1 1z"/><path fill="url(#ink1)" d="M2 2z"/><path fill="#eeffee" d="M3 3z"/></svg>',
    width: 4,
    height: 4,
    anchors: 3,
    contours: 3,
    palette: ["#112233", "#eeffee"],
    layers: [
      { color: "#112233", loops: [], opacity: 0.5 },
      {
        color: "#112233",
        loops: [],
        gradient: {
          kind: "linear" as const,
          x1: 0,
          x2: 1,
          y1: 0,
          y2: 1,
          stops: [],
        },
      },
      { color: "#eeffee", loops: [] },
    ],
  };
  const { inks, paint } = prepareHostedColors(source);
  expect(inks).toEqual(source.palette);
  const first = paint(new Map([["#112233", "#eeffee80"]]));
  expect(first.layers[0].opacity).toBe(0.25098);
  expect(first.svg).toContain('fill="#eeffee" fill-opacity="0.25098"');
  expect(first.layers[1]).toBe(source.layers[1]);
  expect(first.svg).toContain('fill="url(#ink1)"');
  const next = paint(new Map([["#eeffee", "#000000"]]));
  expect(next.layers[0]).toBe(source.layers[0]);
  expect(next.layers[2].color).toBe("#000000");
  expect(paint(new Map())).toBe(source);
});
