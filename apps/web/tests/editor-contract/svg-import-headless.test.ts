import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { importSvg } from "@punchpress/engine";
import {
  AssetRecordType,
  findRecordIssues,
  NodeRecordType,
} from "@punchpress/punch-schema";

const HAND_MIXED = readFileSync(
  new URL(
    "../../../../packages/engine/fixtures/svg-import/hand-mixed.svg",
    import.meta.url
  ),
  "utf8"
);

// Runs the import with no DOM globals, as a server would.
const importWithoutDom = async (source: string) => {
  const globals = globalThis as Record<string, unknown>;
  const saved = { DOMParser: globals.DOMParser, document: globals.document };
  globals.DOMParser = undefined;
  globals.document = undefined;

  try {
    return await importSvg(source);
  } finally {
    Object.assign(globals, saved);
  }
};

describe("svg import: headless", () => {
  test("imports without a DOM into records that pass the store validators", async () => {
    const { issues, records, rootId } = await importWithoutDom(HAND_MIXED);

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
            record,
          ])
        )
      )
    ).toEqual([]);
    expect(
      records.nodes.map((node) => [
        node.parentId === rootId ? "child" : node.parentId,
        node.type,
        node.type === "path" ? node.transform : node.name,
      ])
    ).toEqual([
      ["root", "group", "Imported SVG"],
      ["child", "path", { rotation: 0, scaleX: 1, scaleY: 1, x: 50, y: 30 }],
      ["child", "path", { rotation: 0, scaleX: 1, scaleY: 1, x: 150, y: 30 }],
      ["child", "path", { rotation: 0, scaleX: 1, scaleY: 1, x: 40, y: 65 }],
      ["child", "path", { rotation: 0, scaleX: 1, scaleY: 1, x: 122, y: 72 }],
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
    expect(issues).toEqual([
      {
        fallback: "#ffffff",
        id: "glow",
        kind: "unsupported-paint",
        paint: "radial-gradient",
      },
      { count: 1, kind: "empty-geometry", path: "svg" },
      {
        count: 1,
        element: "script",
        kind: "unsupported-element",
        path: "svg",
      },
    ]);
  });
});
