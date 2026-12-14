import {
  type Editor,
  incrementPerfCounter,
  measurePerf,
  PERF_COUNTERS,
  PERF_SPANS,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import type { PerformanceBenchmarkContext } from "../performance-benchmark-types";
import { importSvgNodes } from "./import-svg-nodes";
import { positionViewport } from "./viewport-motion";

const LARGE_SVG_URL = "/performance/large-svg.svg";

let largeSvgSourcePromise: Promise<string> | null = null;

const getLargeSvgSource = () => {
  largeSvgSourcePromise ??= fetch(LARGE_SVG_URL).then((response) => {
    if (!response.ok) {
      throw new Error(`Unable to load large SVG fixture: ${response.status}`);
    }

    return response.text();
  });

  return largeSvgSourcePromise;
};

export const recordLargeSvgStats = (editor: Editor) => {
  const pathNodeCount = editor.nodes.all.filter(
    (node: { type: string }) => node.type === "path"
  ).length;
  const groupNodeCount = editor.nodes.all.filter(
    (node: { type: string }) => node.type === "group"
  ).length;
  const canvasNodeCount =
    typeof document === "undefined"
      ? 0
      : document.querySelectorAll(".canvas-node").length;
  const imageSurfaceCount =
    typeof document === "undefined"
      ? 0
      : document.querySelectorAll(".canvas-node-layer image").length;
  const rasterSurfaceCount =
    typeof document === "undefined"
      ? 0
      : document.querySelectorAll(
          '.canvas-node-layer image[data-render-surface="raster"]'
        ).length;
  const renderedPathCount =
    typeof document === "undefined"
      ? 0
      : document.querySelectorAll(".canvas-node-layer svg path").length;

  incrementPerfCounter(
    PERF_COUNTERS.largeSvgTotalNodes,
    editor.nodes.all.length
  );
  incrementPerfCounter(PERF_COUNTERS.largeSvgPathNodes, pathNodeCount);
  incrementPerfCounter(PERF_COUNTERS.largeSvgGroupNodes, groupNodeCount);
  incrementPerfCounter(PERF_COUNTERS.largeSvgCanvasNodes, canvasNodeCount);
  incrementPerfCounter(PERF_COUNTERS.largeSvgImageSurfaces, imageSurfaceCount);
  incrementPerfCounter(
    PERF_COUNTERS.largeSvgRasterSurfaces,
    rasterSurfaceCount
  );
  incrementPerfCounter(PERF_COUNTERS.largeSvgRenderedPaths, renderedPathCount);
};

export const loadLargeSvgDocument = async (editor: Editor) => {
  const svg = await getLargeSvgSource();
  const nodes = await measurePerf(PERF_SPANS.importSvgParse, () =>
    importSvgNodes(svg, { x: 2250, y: 2700 })
  );

  measurePerf(PERF_SPANS.documentLoadApply, () => {
    editor.document.load(createPunchFileFromNodes(nodes));
  });

  return nodes[0]?.id || null;
};

export const getLargeSvgRootId = (editor: Editor) => {
  const rootId = editor.nodes.layerIds[0];

  if (!rootId) {
    throw new Error("Large SVG benchmark did not create a root node.");
  }

  return rootId;
};

export const setupLargeSvgDocument = async (
  {
    editor,
    waitForFrames,
  }: Pick<PerformanceBenchmarkContext, "editor" | "waitForFrames">,
  {
    selectRoot = false,
    viewport,
    warmupFrames = 12,
  }: {
    selectRoot?: boolean;
    viewport: { x: number; y: number; zoom: number };
    warmupFrames?: number;
  }
) => {
  const rootId = await loadLargeSvgDocument(editor);

  if (!rootId) {
    throw new Error("Large SVG benchmark did not create a root node.");
  }

  if (selectRoot) {
    editor.selection.set([rootId]);
  }

  positionViewport(editor, viewport);
  await waitForFrames(warmupFrames);
};

export const getRootSelectionBounds = (editor: Editor) => {
  const rootId = editor.selection.ids[0];
  const frame = rootId
    ? editor.nodes.getSelectionTransformFrame([rootId], {})
    : null;
  if (!(rootId && frame?.bounds)) {
    throw new Error("Unable to find large SVG transform bounds.");
  }
  return { bounds: frame.bounds, rootId };
};

export const getBenchmarkSelectionColor = (editor: Editor) => {
  const selectionColor = editor.selection.getProperties().selectionColors[0];

  if (!selectionColor) {
    throw new Error("Large SVG benchmark did not expose selection colors.");
  }

  return selectionColor;
};
