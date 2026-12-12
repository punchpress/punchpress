import { importSvg } from "@punchpress/engine";

export const importSvgNodes = async (
  svg: string,
  point: { x: number; y: number }
) => {
  const { records } = await importSvg(svg, {
    target: { kind: "point", ...point },
  });

  return records.nodes.map(({ index, meta, typeName, ...node }) => node);
};
