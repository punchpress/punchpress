import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";

const createComposedVectorDocument = () =>
  createPunchFileFromNodes([
    {
      id: "vector-a",
      name: "Vector A",
      parentId: "root",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      type: "vector",
      visible: true,
    },
    {
      appearance: createSolidAppearance({
        fill: "#ffffff",
        stroke: "#000000",
        strokeWidth: 12,
      }),
      closed: true,
      fillRule: "nonzero",
      id: "vector-a-path-1",
      parentId: "vector-a",
      segments: [
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: -120, y: -90 },
          pointType: "corner",
        },
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: 120, y: -90 },
          pointType: "corner",
        },
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: 120, y: 90 },
          pointType: "corner",
        },
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: -120, y: 90 },
          pointType: "corner",
        },
      ],
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 420,
        y: 280,
      },
      type: "path",
      visible: true,
    },
  ] as never);

describe("vector render surface hit testing", () => {
  test("composed vector containers hit-test painted child path pixels", () => {
    const editor = new Editor();

    editor.document.load(createComposedVectorDocument());

    expect(editor.nodes.getRenderFrame("vector-a")?.bounds).toMatchObject({
      maxX: 546,
      maxY: 376,
      minX: 294,
      minY: 184,
    });
    expect(editor.nodes.hitTestPoint("vector-a", { x: 420, y: 280 })).toBe(
      true
    );
    expect(editor.nodes.hitTestPoint("vector-a", { x: 600, y: 280 })).toBe(
      false
    );
  });

  test("single-segment open path computes fallback bounds without throwing", () => {
    const editor = new Editor();

    editor.document.load(
      createPunchFileFromNodes([
        {
          appearance: createSolidAppearance({
            fill: null,
            stroke: "#000000",
            strokeWidth: 4,
          }),
          closed: false,
          fillRule: "nonzero",
          id: "single-point-path",
          parentId: "root",
          segments: [
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: 10, y: 20 },
              pointType: "corner",
            },
          ],
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 100,
            y: 200,
          },
          type: "path",
          visible: true,
        },
      ] as never)
    );

    const geometry = editor.nodes.getGeometry("single-point-path");
    expect(geometry?.bbox).toMatchObject({
      maxX: 12,
      maxY: 22,
      minX: 8,
      minY: 18,
    });
  });
});
