import { importSvg } from "@punchpress/engine";

// Benchmark scenes load whole documents, so imported records go back to
// plain nodes (no record envelope) for `createPunchFileFromNodes`. The
// fixtures hold no images, so no asset joins are needed.
export const importSvgNodes = async (
  svg: string,
  point: { x: number; y: number }
) => {
  const { records } = await importSvg(svg, {
    target: { kind: "point", ...point },
  });

  return records.nodes.map(({ index, meta, typeName, ...node }) => node);
};
