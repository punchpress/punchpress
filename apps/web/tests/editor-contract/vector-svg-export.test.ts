import { describe, expect, test } from "bun:test";
import {
  createDefaultImageNode,
  createSolidAppearance,
  Editor,
} from "@punchpress/engine";

const createVectorNodes = () => {
  return [
    {
      id: "vector-node",
      name: "Vector",
      parentId: "root",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      type: "vector" as const,
      visible: true,
    },
    {
      closed: true,
      appearance: createSolidAppearance({
        cap: "square",
        fill: "rgba(255, 0, 0, 0.4)",
        join: "miter",
        miterLimit: 12,
        stroke: "rgba(0, 0, 0, 0.6)",
        strokeWidth: 14,
      }),
      fillRule: "evenodd" as const,
      id: "vector-node-path-1",
      parentId: "vector-node",
      segments: [
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: -120, y: -90 },
          pointType: "corner" as const,
        },
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: 120, y: -90 },
          pointType: "corner" as const,
        },
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: 120, y: 90 },
          pointType: "corner" as const,
        },
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: -120, y: 90 },
          pointType: "corner" as const,
        },
      ],
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 320,
        y: 220,
      },
      type: "path" as const,
      visible: true,
    },
  ];
};

describe("vector svg export", () => {
  test("exports vector paint and stroke style attributes", async () => {
    const editor = new Editor();

    editor.getState().loadNodes(createVectorNodes() as never);

    const svg = await editor.document.export();

    expect(svg).toContain('fill="#ff0000" fill-opacity="0.4"');
    expect(svg).toContain('stroke="#000000" stroke-opacity="0.6"');
    expect(svg.split("<metadata>")[0]).not.toContain("rgba(");
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).toContain('stroke-linecap="square"');
    expect(svg).toContain('stroke-linejoin="miter"');
    expect(svg).toContain('stroke-miterlimit="12"');
  });

  test("exports image nodes with canvas stretching semantics", async () => {
    const editor = new Editor();
    const imageNode = {
      ...createDefaultImageNode({
        height: 180,
        name: "Wide image",
        src: "data:image/png;base64,test",
        width: 360,
      }),
      id: "wide-image",
    };

    editor.getState().loadNodes([imageNode] as never);

    const svg = await editor.document.export();

    expect(svg).toContain('href="data:image/png;base64,test"');
    expect(svg).toContain('width="360"');
    expect(svg).toContain('height="180"');
    expect(svg).toContain('preserveAspectRatio="none"');
  });
});
