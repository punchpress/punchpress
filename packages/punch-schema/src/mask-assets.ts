import type { LayerMaskDocument } from "./mask-schema";
import type { AssetRecord } from "./records/asset-record";

// Layer mask pixels live on an `asset` record like image pixels. Engine
// nodes carry the resolved `src` on `mask`; records carry only `assetId`.

export const createMaskAssetRecord = (
  id: string,
  mask: Pick<LayerMaskDocument, "bounds">,
  src: string | null,
  meta: AssetRecord["meta"] = {}
): AssetRecord => {
  return {
    id,
    meta,
    props: {
      h: mask.bounds.height || 1,
      mimeType: "image/png",
      name: "Mask",
      src,
      w: mask.bounds.width || 1,
    },
    type: "image",
    typeName: "asset",
  };
};

export const withMaskSrc = <TNode extends object>(
  node: TNode,
  getSrc: (assetId: string) => string | null
): TNode => {
  const mask = getMask(node);
  const src = mask?.assetId ? getSrc(mask.assetId) : null;

  return src ? { ...node, mask: { ...mask, src } } : node;
};

export const withoutMaskSrc = <TNode extends object>(node: TNode): TNode => {
  const mask = getMask(node);

  if (mask?.src === undefined) {
    return node;
  }

  const { src: _src, ...rest } = mask;
  return { ...node, mask: rest };
};

const getMask = (node: object) => {
  return (node as { mask?: LayerMaskDocument | null }).mask;
};
