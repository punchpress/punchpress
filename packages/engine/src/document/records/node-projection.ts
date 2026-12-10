import {
  type AssetRecord,
  getOrderedNodes,
  type NodeRecord,
  type PunchRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";

type Records = Readonly<Record<string, PunchRecord>>;
type ResolveAssetSrc = (asset: AssetRecord) => string | null;

// The engine reads documents as a paint-ordered `nodes` array (tldraw's
// `getCurrentPageShapesSorted`). Node records pass through by reference;
// image nodes are joined with their asset's resolved `src`. Unchanged
// records keep their projected objects so React memoization holds.
export class NodeProjection {
  private joinedNodes = new WeakMap<
    NodeRecord,
    { maskSrc: string | null; node: any; src: string | null }
  >();
  private nodes: any[] = [];
  private readonly recordByNode = new WeakMap<object, NodeRecord>();
  private records: Records | null = null;
  private resolveSrc: ResolveAssetSrc;

  constructor(resolveSrc: ResolveAssetSrc) {
    this.resolveSrc = resolveSrc;
  }

  get current() {
    return this.nodes;
  }

  getRecord(node: object) {
    return this.recordByNode.get(node);
  }

  // True when array order and parents match the projection, so every
  // stored sibling index is still valid.
  hasSameOrder(nodes: readonly { id: string; parentId?: string }[]) {
    return (
      nodes.length === this.nodes.length &&
      nodes.every((node, index) => {
        const current = this.nodes[index];
        return (
          node.id === current.id &&
          (node.parentId || ROOT_PARENT_ID) === current.parentId
        );
      })
    );
  }

  project(records: Records, { force = false } = {}) {
    if (records === this.records && !force) {
      return this.nodes;
    }

    const ordered = this.getOrder(records);
    const next = ordered.map((record) => this.toNode(record, records));
    const isSame =
      next.length === this.nodes.length &&
      next.every((node, index) => node === this.nodes[index]);

    this.records = records;

    if (!isSame) {
      this.nodes = next;
    }

    return this.nodes;
  }

  private getOrder(records: Records): NodeRecord[] {
    const previous = this.records;
    let count = 0;

    for (const id in records) {
      if (records[id].typeName === "node") {
        count += 1;
      }
    }

    if (previous && count === this.nodes.length) {
      const ordered: NodeRecord[] = [];

      for (const node of this.nodes) {
        const record = records[node.id] as NodeRecord | undefined;
        const before = previous[node.id] as NodeRecord | undefined;

        if (
          record?.typeName !== "node" ||
          record.parentId !== before?.parentId ||
          record.index !== before?.index
        ) {
          return this.sort(records);
        }

        ordered.push(record);
      }

      return ordered;
    }

    return this.sort(records);
  }

  private sort(records: Records) {
    return getOrderedNodes(
      Object.values(records).filter(
        (record): record is NodeRecord => record.typeName === "node"
      )
    );
  }

  // Engine nodes are records without the envelope (`typeName`, `index`,
  // `meta`): array position carries order. Image nodes and layer masks gain
  // their asset's resolved `src`; path nodes gain the `segments`/`closed` mirror of their
  // primary contour that engine code reads.
  private toNode(record: NodeRecord, records: Records) {
    const src =
      record.type === "image"
        ? this.getAssetSrc(record.assetId, records)
        : null;
    const maskSrc =
      "mask" in record && record.mask?.assetId
        ? this.getAssetSrc(record.mask.assetId, records)
        : null;
    const cached = this.joinedNodes.get(record);

    if (cached && cached.src === src && cached.maskSrc === maskSrc) {
      return cached.node;
    }

    const {
      index: _index,
      meta: _meta,
      typeName: _typeName,
      ...node
    } = record as NodeRecord & Record<string, unknown>;
    const asset = record.type === "image" ? records[record.assetId] : null;

    if (maskSrc) {
      node.mask = { ...(node.mask as object), src: maskSrc };
    }

    if (record.type === "path") {
      const primary = record.contours[0];
      Object.assign(node, {
        closed: primary?.closed ?? false,
        segments: primary?.segments ?? [],
      });
    }

    if (src && asset?.typeName === "asset") {
      Object.assign(node, { mimeType: asset.props.mimeType, src });
    }

    this.joinedNodes.set(record, { maskSrc, node, src });
    this.recordByNode.set(node, record);
    return node;
  }

  private getAssetSrc(assetId: string, records: Records) {
    const asset = records[assetId];
    return asset?.typeName === "asset" ? this.resolveSrc(asset) : null;
  }
}
