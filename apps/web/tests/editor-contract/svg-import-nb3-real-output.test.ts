import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  createDefaultArtboardNode,
  Editor,
  importSvg,
} from "@punchpress/engine";

// Raw Nano Banana 3 `svg_layering` output, captured 2026-12-10.
const NB3_MELE = readFileSync(
  new URL(
    "../../../../packages/engine/fixtures/svg-import/nb3-mele-kalikimaka.svg",
    import.meta.url
  ),
  "utf8"
);

// The arc typography from a second live call (a 1024 badge), without its
// 12 MB of embedded rasters.
const NB3_BADGE_ARCS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <path id="arc-top" d="M 204,512 A 308,308 0 1,1 820,512" fill="none" />
    <path id="arc-bottom" d="M 150,512 A 362,362 0 1,0 874,512" fill="none" />
  </defs>
  <g id="layer-arc-typography">
    <text font-family="&apos;Oswald&apos;, sans-serif" font-weight="700" font-size="76" letter-spacing="4.5" fill="#242320">
      <textPath href="#arc-top" startOffset="50%" text-anchor="middle">I PAUSED MY GAME</textPath>
    </text>
    <text font-family="&apos;Oswald&apos;, sans-serif" font-weight="700" font-size="76" letter-spacing="5.5" fill="#242320">
      <textPath href="#arc-bottom" startOffset="50%" text-anchor="middle">TO BE HERE</textPath>
    </text>
  </g>
</svg>`;

const getLayerTree = (editor: Editor, parentId: string) =>
  editor.nodes.all
    .filter((node) => node.parentId === parentId)
    .map((node) => {
      if (node.type === "group") {
        return { children: getLayerTree(editor, node.id), name: node.name };
      }

      if (node.type === "text") {
        return {
          family: node.font.family,
          style: node.font.style,
          text: node.text,
          warp: node.warp,
          x: node.transform.x,
          y: node.transform.y,
        };
      }

      return { type: node.type };
    });

describe("svg import: real NB3 svg_layering output", () => {
  test("keeps the arched headline, the subhead, and the raster illustration as layers", async () => {
    const editor = new Editor();
    const artboard = createDefaultArtboardNode("Print");
    editor.nodes.insert([artboard]);

    const result = await editor.putExternalContent({
      point: { x: 2250, y: 2700 },
      text: NB3_MELE,
      type: "svg-text",
    });

    expect(getLayerTree(editor, artboard.id)).toEqual([
      {
        children: [
          { type: "path" },
          {
            children: [
              { children: [{ type: "image" }], name: "subject-santa" },
            ],
            name: "layer-illustration",
          },
          {
            children: [
              {
                children: [
                  {
                    family: "Pacifico",
                    style: "Regular",
                    text: "Mele Kalikimaka",
                    warp: { bend: -2.311, kind: "arch" },
                    x: 2250,
                    y: 2607.5,
                  },
                ],
                name: "title-mele",
              },
            ],
            name: "layer-headline",
          },
          {
            children: [
              { type: "path" },
              { type: "path" },
              { type: "path" },
              { type: "path" },
              {
                family: "Montserrat",
                style: "Bold",
                text: "ALOHA FROM THE ISLANDS",
                warp: { kind: "none" },
                x: 2250,
                y: 2669.5,
              },
            ],
            name: "layer-subheadline",
          },
        ],
        name: "Imported SVG",
      },
    ]);
    expect(
      editor.store
        .allRecords()
        .filter((record) => record.typeName === "asset")
        .map((record) => [
          record.props.w,
          record.props.h,
          record.props.mimeType,
        ])
    ).toEqual([[1817, 2272, "image/png"]]);
    expect(result?.issues).toEqual([
      {
        count: 1,
        kind: "approximated",
        path: "svg/g#layer-headline/g#title-mele",
        what: "text-path",
      },
      {
        font: {
          family: "Pacifico",
          fullName: "Pacifico Regular",
          postscriptName: "Pacifico-Regular",
          style: "Regular",
        },
        kind: "missing-font",
      },
      {
        font: {
          family: "Montserrat",
          fullName: "Montserrat Bold",
          postscriptName: "Montserrat-Bold",
          style: "Bold",
        },
        kind: "missing-font",
      },
    ]);

    editor.history.undo();

    expect(editor.nodes.all.map((node) => node.id)).toEqual([artboard.id]);
  });

  test("keeps badge text on its circles, reading along the inside at the bottom", async () => {
    const { records } = await importSvg(NB3_BADGE_ARCS);

    expect(
      records.nodes.flatMap((node) =>
        node.type === "text"
          ? [
              {
                text: node.text,
                tracking: node.tracking,
                warp: node.warp,
                x: node.transform.x,
                y: node.transform.y,
              },
            ]
          : []
      )
    ).toEqual([
      {
        text: "I PAUSED MY GAME",
        tracking: 0,
        warp: {
          inverted: false,
          kind: "circle",
          pathPosition: 0,
          radius: 308.13,
          sweepDeg: 129.14,
        },
        x: 512,
        y: 204,
      },
      {
        text: "TO BE HERE",
        tracking: 0,
        warp: {
          inverted: true,
          kind: "circle",
          pathPosition: 0.5,
          radius: 362.102,
          sweepDeg: 67.359,
        },
        x: 512,
        y: 149.795,
      },
    ]);
  });
});
