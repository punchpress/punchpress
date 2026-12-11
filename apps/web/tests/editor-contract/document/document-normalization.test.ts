import { describe, expect, test } from "bun:test";
import {
  createRasterAssetId,
  createSnapshotFromNodes,
  getSnapshotNodes,
  normalizeNodesForSchema,
} from "@punchpress/punch-schema";

const transform = (x: number, y: number, rotation = 0) => ({
  rotation,
  scaleX: 1 as const,
  scaleY: 1 as const,
  x,
  y,
});

const SEGMENT = {
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
  point: { x: 0, y: 0 },
  pointType: "corner" as const,
};

const SEGMENTS = [SEGMENT, SEGMENT, SEGMENT, SEGMENT];

const RED_FILL_APPEARANCE = {
  fills: [
    {
      enabled: true,
      id: "fill-1",
      opacity: 1,
      paint: { color: "#ff0000", kind: "solid" as const },
    },
  ],
  strokes: [],
};

const PIXEL_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";

const VALID_IMAGE_NODE = {
  assetId: "asset_image_node",
  height: 1,
  id: "image-node",
  mimeType: "image/png" as const,
  name: "Pixel",
  opacity: 1,
  parentId: "root",
  src: PIXEL_SRC,
  transform: transform(0, 0),
  type: "image" as const,
  visible: true,
  width: 1,
};

describe("document normalization", () => {
  test("converts path segments+closed mirror into contours and strips top-level keys", () => {
    const pathNode = {
      appearance: RED_FILL_APPEARANCE,
      closed: false,
      fillRule: "evenodd",
      id: "path-1",
      parentId: "root",
      segments: SEGMENTS,
      transform: transform(0, 0),
      type: "path",
      visible: true,
    };

    const [node] = normalizeNodesForSchema([pathNode]) as Record<
      string,
      unknown
    >[];

    expect(Array.isArray(node.contours)).toBe(true);
    const contours = node.contours as {
      closed: boolean;
      segments: unknown[];
    }[];
    expect(contours).toHaveLength(1);
    expect(contours[0].closed).toBe(false);
    expect(contours[0].segments).toEqual(SEGMENTS);
    expect("segments" in node).toBe(false);
    expect("closed" in node).toBe(false);
    expect(() => createSnapshotFromNodes([pathNode as never])).not.toThrow();
  });

  test("clamps opacity to [0, 1] and defaults to 1 when missing", () => {
    const [high, low, missing] = normalizeNodesForSchema([
      { id: "n1", opacity: 7, parentId: "root", type: "empty" },
      { id: "n2", opacity: -2, parentId: "root", type: "empty" },
      { id: "n3", parentId: "root", type: "empty" },
    ]) as Record<string, unknown>[];

    expect(high.opacity).toBe(1);
    expect(low.opacity).toBe(0);
    expect(missing.opacity).toBe(1);
  });

  test("image node without assetId gets synthesized asset:<sanitized-nodeId>", () => {
    const [node] = normalizeNodesForSchema([
      {
        ...VALID_IMAGE_NODE,
        assetId: undefined,
        id: "img/node:1",
      },
    ]) as Record<string, unknown>[];

    expect(node.assetId).toBe("asset:img_node_1");
  });

  test("createRasterAssetId sanitizes chars outside [a-zA-Z0-9_-]", () => {
    expect(createRasterAssetId("img/node:1")).toBe("asset:img_node_1");
    expect(createRasterAssetId("simple")).toBe("asset:simple");
    expect(createRasterAssetId("a.b.c")).toBe("asset:a_b_c");
  });

  test("createSnapshotFromNodes creates asset records for image nodes and round-trips", () => {
    const snapshot = createSnapshotFromNodes([VALID_IMAGE_NODE]);
    const assetId = "asset:asset_image_node";

    expect(snapshot.store[assetId]).toMatchObject({
      id: assetId,
      props: {
        mimeType: "image/png",
        name: "Pixel",
        src: PIXEL_SRC,
      },
      type: "image",
      typeName: "asset",
    });
    expect(getSnapshotNodes(snapshot)).toEqual([
      { ...VALID_IMAGE_NODE, assetId },
    ]);
  });
});
