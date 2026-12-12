import { importSvg } from "@punchpress/engine";
import type { NodeRecord } from "@punchpress/punch-schema";
import type { AgentOp } from "./op-schema";
import { AgentOpError, type WorkingCopy } from "./working-copy";

type PlaceSvg = Extract<AgentOp, { op: "place_svg" }>;

// Parse before taking the working copy, just like image loading. Never silently
// commit a partial import or let embedded assets bypass the host upload path.
export const prepareSvg = async (op: PlaceSvg) => {
  const { rootId, records, issues } = await importSvg(op.svg, {
    name: op.name,
  });
  if (!rootId || issues.length) {
    throw new AgentOpError(`SVG import: ${JSON.stringify(issues.slice(0, 3))}`);
  }
  if (
    records.nodes.some((node) => node.type !== "group" && node.type !== "path")
  ) {
    throw new AgentOpError(
      "place_svg accepts vector artwork only. Use create text or place_image separately."
    );
  }
  return { rootId, nodes: records.nodes };
};

export type PreparedSvg = Awaited<ReturnType<typeof prepareSvg>>;

export const placeSvg = (
  copy: WorkingCopy,
  parentId: string,
  op: PlaceSvg,
  artwork: PreparedSvg
) => {
  const origin = copy.frameOrigin(parentId);
  const id = op.id ?? artwork.rootId;
  const index = copy.indexAt(parentId, op.index);
  const placed: NodeRecord[] = [];
  for (const node of artwork.nodes) {
    if (node.id === artwork.rootId) {
      placed.push({ ...node, id, index, parentId });
      continue;
    }
    const child = {
      ...node,
      parentId: node.parentId === artwork.rootId ? id : node.parentId,
    };
    if (child.type === "path") {
      child.transform = {
        ...child.transform,
        x: child.transform.x + origin.x + (op.x ?? 0),
        y: child.transform.y + origin.y + (op.y ?? 0),
      };
    }
    placed.push(child);
  }
  for (const node of placed) {
    if (copy.records.has(node.id))
      throw new AgentOpError(`Id ${node.id} is taken.`);
    copy.put(node);
  }
  return placed.map((node) => node.id);
};
