import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";

const ADD_COMPOUND_SOURCE_DOCUMENT = createPunchFileFromNodes([
  {
    id: "vector-node",
    name: "Vector",
    pathComposition: "independent",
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
    closed: true,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#c05a53", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 6,
        },
      ],
    },
    fillRule: "nonzero",
    id: "vector-node-path-1",
    parentId: "vector-node",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -140, y: -110 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 0, y: -180 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 150, y: -100 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 180, y: 80 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 10, y: 170 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -190, y: 60 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 540,
      y: 360,
    },
    type: "path",
    visible: true,
  },
  {
    closed: true,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#c05a53", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 6,
        },
      ],
    },
    fillRule: "nonzero",
    id: "vector-node-path-2",
    parentId: "vector-node",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -50, y: -30 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 35, y: -95 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 90, y: -20 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 65, y: 70 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -20, y: 70 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 540,
      y: 360,
    },
    type: "path",
    visible: true,
  },
] as never);

const FILL_COMPOUND_DOCUMENT = createPunchFileFromNodes([
  {
    id: "vector-node",
    name: "Vector",
    pathComposition: "compound-fill",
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
    closed: true,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#c05a53", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 6,
        },
      ],
    },
    fillRule: "evenodd",
    id: "vector-node-path-1",
    parentId: "vector-node",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -140, y: -110 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 0, y: -180 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 150, y: -100 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 180, y: 80 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 10, y: 170 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -190, y: 60 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 540,
      y: 360,
    },
    type: "path",
    visible: true,
  },
  {
    closed: true,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#c05a53", kind: "solid" },
        },
      ],
      strokes: [
        {
          enabled: true,
          id: "stroke-1",
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          align: "center",
          cap: "round",
          join: "round",
          miterLimit: 4,
          width: 6,
        },
      ],
    },
    fillRule: "evenodd",
    id: "vector-node-path-2",
    parentId: "vector-node",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -50, y: -30 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 35, y: -95 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 90, y: -20 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 65, y: 70 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -20, y: 70 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 540,
      y: 360,
    },
    type: "path",
    visible: true,
  },
] as never);

test(
  "making a compound path collapses the vector render to one boolean-add svg path",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ADD_COMPOUND_SOURCE_DOCUMENT);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.selection.select("vector-node");
      editor?.document.paths.makeCompound();
    });

    await expect
      .poll(() => {
        return page.evaluate(() => {
          const editor = window.__PUNCHPRESS_EDITOR__;
          const dump = editor?.getDebugDump();
          const vectorNode = document.querySelector(
            '.canvas-node[data-node-id="vector-node"]'
          );
          const renderedPaths = vectorNode?.querySelectorAll("path") || [];

          return {
            vectorNode: dump?.document?.serialized
              ? JSON.parse(dump.document.serialized).records.find(
                  (node) => node.id === "vector-node"
                )
              : null,
            childPaths: dump?.document?.serialized
              ? JSON.parse(dump.document.serialized)
                  .records.filter((node) => node.parentId === "vector-node")
                  .map((node) => ({
                    fillRule: node.fillRule || null,
                    id: node.id,
                  }))
              : [],
            renderedPathCount: renderedPaths.length,
            renderedPathD:
              renderedPaths[0]?.getAttribute("d")?.match(/M/g)?.length || 0,
            renderedPathFillRule:
              renderedPaths[0]?.getAttribute("fill-rule") ||
              renderedPaths[0]?.getAttribute("fillRule") ||
              null,
          };
        });
      })
      .toEqual({
        childPaths: [
          {
            fillRule: "nonzero",
            id: "vector-node-path-1",
          },
          {
            fillRule: "nonzero",
            id: "vector-node-path-2",
          },
        ],
        vectorNode: expect.objectContaining({
          id: "vector-node",
          pathComposition: "unite",
        }),
        renderedPathCount: 1,
        renderedPathD: 1,
        renderedPathFillRule: "nonzero",
      });
  }
);

test(
  "loaded fill-compound render stays punched out when path editing starts",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, FILL_COMPOUND_DOCUMENT);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.selection.select("vector-node");
      editor?.tools.pathEditing.start("vector-node");
    });

    await expect
      .poll(() => {
        return page.evaluate(() => {
          const editor = window.__PUNCHPRESS_EDITOR__;
          const vectorNode = document.querySelector(
            '.canvas-node[data-node-id="vector-node"]'
          );
          const renderedPaths = vectorNode?.querySelectorAll("path") || [];

          return {
            pathEditingNodeId:
              editor?.getDebugDump()?.editing?.pathNodeId || null,
            renderedPathCount: renderedPaths.length,
            renderedPathD:
              renderedPaths[0]?.getAttribute("d")?.match(/M/g)?.length || 0,
            renderedPathFillRule:
              renderedPaths[0]?.getAttribute("fill-rule") ||
              renderedPaths[0]?.getAttribute("fillRule") ||
              null,
          };
        });
      })
      .toEqual({
        pathEditingNodeId: "vector-node-path-2",
        renderedPathCount: 1,
        renderedPathD: 2,
        renderedPathFillRule: "evenodd",
      });
  }
);

test(
  "path editing a loaded fill-compound vector does not show a duplicate hover preview for the parent vector",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, FILL_COMPOUND_DOCUMENT);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.selection.select("vector-node");
      editor?.tools.pathEditing.start("vector-node");
      editor?.selection.setHoveredNode("vector-node");
    });

    await expect
      .poll(() => {
        return page.evaluate(() => {
          const editor = window.__PUNCHPRESS_EDITOR__;

          return {
            hoveredNodeId: editor?.selection.hoveredNodeId || null,
            hoverPreviewCount: document.querySelectorAll(
              ".canvas-hover-preview"
            ).length,
            pathEditingNodeId: editor?.tools.pathEditing.nodeId || null,
          };
        });
      })
      .toEqual({
        hoveredNodeId: "vector-node",
        hoverPreviewCount: 0,
        pathEditingNodeId: "vector-node-path-2",
      });
  }
);
