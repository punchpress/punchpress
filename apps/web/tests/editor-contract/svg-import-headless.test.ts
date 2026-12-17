import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  createDefaultArtboardNode,
  Editor,
  importSvg,
} from "@punchpress/engine";
import {
  AssetRecordType,
  findRecordIssues,
  NodeRecordType,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";

const HAND_MIXED = readFileSync(
  new URL(
    "../../../../packages/engine/fixtures/svg-import/hand-mixed.svg",
    import.meta.url
  ),
  "utf8"
);

const FRAME = {
  bounds: { height: 200, width: 400, x: 0, y: 0 },
  frameId: "frame",
  kind: "frame",
} as const;

const importWithoutDom = (
  source: string,
  options?: Parameters<typeof importSvg>[1]
) => {
  expect(globalThis.DOMParser).toBeUndefined();
  expect(globalThis.document).toBeUndefined();
  return importSvg(source, options);
};

describe("svg import: headless", () => {
  test("accepts mixed-case CSS keywords and keeps gradient IDs case-sensitive", async () => {
    const { records, issues } = await importWithoutDom(`
      <svg width="100" height="100">
        <defs>
          <linearGradient id="Ink">
            <stop stop-color="#123456"/>
            <stop offset="1" stop-color="#567890"/>
          </linearGradient>
        </defs>
        <g color="#244455" fill="#fb5b00">
          <path fill="currentcolor" fill-rule="EvenOdd" stroke="URL(#Ink)"
            style="stroke-linecap:ROUND; stroke-linejoin:Bevel"
            d="M0 0h100v100H0z M10 10h80v80H10z"/>
          <path style="fill:INHERIT" d="M0 0h10v10z"/>
        </g>
      </svg>
    `);

    expect(issues).toEqual([]);
    expect(records.nodes.filter((node) => node.type === "path")).toMatchObject([
      {
        appearance: {
          fills: [{ paint: { color: "#244455" } }],
          strokes: [
            { cap: "round", join: "bevel", paint: { kind: "linear-gradient" } },
          ],
        },
        fillRule: "evenodd",
      },
      { appearance: { fills: [{ paint: { color: "#fb5b00" } }] } },
    ]);
  });

  test("imports without a DOM into records that pass the store validators", async () => {
    const { issues, records, rootId } = await importWithoutDom(HAND_MIXED, {
      target: FRAME,
    });
    const names = new Map(records.nodes.map((node) => [node.id, node.name]));

    for (const node of records.nodes) {
      expect(() => NodeRecordType.validate(node)).not.toThrow();
    }

    for (const asset of records.assets) {
      expect(() => AssetRecordType.validate(asset)).not.toThrow();
    }

    expect(
      findRecordIssues(
        Object.fromEntries(
          [...records.nodes, ...records.assets].map((record) => [
            record.id,
            record.id === rootId
              ? { ...record, parentId: ROOT_PARENT_ID }
              : record,
          ])
        )
      )
    ).toEqual([]);
    // The 100% x 100% root fits its 200 x 100 viewBox into the 400 x 200
    // frame: every position doubles.
    expect(
      records.nodes.map((node) => [
        node.parentId === rootId
          ? "root"
          : (names.get(node.parentId) ?? node.parentId),
        node.type,
        node.type === "text" ? node.text : (node.name ?? null),
        node.transform.x,
        node.transform.y,
        node.opacity,
        node.visible,
      ])
    ).toEqual([
      ["frame", "group", "Imported SVG", 0, 0, 1, true],
      ["root", "path", null, 100, 60, 1, true],
      ["root", "path", null, 300, 60, 1, true],
      ["root", "path", null, 80, 130, 1, true],
      ["root", "path", null, 244, 144, 0.5, true],
      ["root", "path", null, 264, 144, 1, false],
      ["root", "group", "badge", 0, 0, 1, true],
      ["badge", "path", null, 360, 140, 1, true],
      ["root", "path", null, 200, 195, 1, true],
      ["root", "group", "caption", 0, 0, 1, true],
      ["caption", "text", "Line&nbsp;1", 200, 20, 1, true],
      ["caption", "text", "Line 2", 200, 44, 1, true],
      ["root", "text", "Tilt", 305.6, 165.6, 1, true],
      ["root", "image", "photo", 0, 0, 1, true],
    ]);
    expect(
      records.nodes[1].type === "path" && records.nodes[1].appearance.fills
    ).toEqual([
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: {
          end: { x: 1, y: 0 },
          kind: "linear-gradient",
          start: { x: 0, y: 0 },
          stops: [
            { color: "#ff7e5f", id: "stop-1", offset: 0, opacity: 1 },
            { color: "#feb47b", id: "stop-2", offset: 1, opacity: 0.5 },
          ],
        },
      },
    ]);
    // User-space default x2="100%" spans the 200-wide viewport.
    const band = records.nodes[8];
    expect(
      band.type === "path" &&
        band.appearance.fills[0].paint.kind === "linear-gradient" && [
          band.appearance.fills[0].paint.start,
          band.appearance.fills[0].paint.end,
        ]
    ).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]);
    // A rotated node keeps its rotation, so its gradient stays horizontal in
    // the node's own box.
    const tilt = records.nodes.find(
      (node) => node.type === "text" && node.text === "Tilt"
    );
    expect(
      tilt?.type === "text" &&
        tilt.appearance.fills[0].paint.kind === "linear-gradient" && [
          tilt.transform.rotation,
          tilt.appearance.fills[0].paint.start,
          tilt.appearance.fills[0].paint.end,
        ]
    ).toEqual([90, { x: 0, y: 0 }, { x: 1, y: 0 }]);
    // An uppercase DATA: URI whose JPEG pads markers with 0xFF fill bytes.
    expect(
      records.assets.map((asset) => [
        asset.props.mimeType,
        asset.props.w,
        asset.props.h,
      ])
    ).toEqual([["image/jpeg", 5, 7]]);
    expect(issues).toEqual([
      {
        count: 1,
        element: "style",
        kind: "unsupported-element",
        path: "svg/defs",
      },
      {
        fallback: "#ffffff",
        id: "glow",
        kind: "unsupported-paint",
        paint: "radial-gradient",
      },
      { count: 1, kind: "empty-geometry", path: "svg" },
      { count: 1, kind: "approximated", path: "svg", what: "text-baseline" },
      {
        count: 1,
        element: "script",
        kind: "unsupported-element",
        path: "svg",
      },
    ]);
  });

  test("only a slice that hides pixels restricts painting inside a Frame", async () => {
    const editor = new Editor();
    const frame = createDefaultArtboardNode("Print");
    editor.nodes.insert([frame]);
    const photo =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR4nGP4z8DwHxkzoAsAAA8hD/EEN8afAAAAAElFTkSuQmCC";
    await editor.putExternalContent({
      point: { x: 2250, y: 2700 },
      text: `<svg width="200" height="100">
        <image width="100" height="100" preserveAspectRatio="xMidYMid slice" href="${photo}"/>
        <image x="100" width="100" height="100" href="${photo}"/>
      </svg>`,
      type: "svg-text",
    });

    const [cropped, fitted] = editor.nodes.all.filter(
      (node) => node.type === "image"
    );
    expect(editor.raster.getWritableBounds(cropped.id)).toEqual({
      height: 100,
      width: 100,
      x: 0,
      y: 0,
    });
    expect(editor.raster.getWritableBounds(fitted.id)?.width).toBe(frame.width);
  });

  test("fits an SVG with no viewBox or size by what it draws", async () => {
    const { records } = await importWithoutDom(
      '<svg xmlns="http://www.w3.org/2000/svg"><rect x="100" y="50" width="20" height="10"/></svg>',
      { target: FRAME }
    );
    const rect = records.nodes[1];

    expect(
      rect.type === "path" && [
        rect.transform.x,
        rect.transform.y,
        rect.contours[0].segments.map((segment) => segment.point),
      ]
    ).toEqual([
      200,
      100,
      [
        { x: -200, y: -100 },
        { x: 200, y: -100 },
        { x: 200, y: 100 },
        { x: -200, y: 100 },
      ],
    ]);
  });
});
