import {
  decodeDataUrl,
  detectStandaloneFontExtension,
  formatAssetRelativePath,
  formatFontRelativePath,
  getLocalFontId,
  type LocalFontDescriptor,
  type NodeDocument,
  sha256Hex,
} from "@punchpress/punch-schema";

export type ReadFontBytes = (
  font: LocalFontDescriptor
) => Promise<ArrayBuffer | null>;

interface CachedEncodedAsset {
  bytes: Uint8Array;
  relativePath: string;
}

const MAX_ENCODED_ASSET_CACHE_ENTRIES = 64;
const encodedAssetCache = new Map<string, CachedEncodedAsset>();

const getCachedEncodedAsset = (src: string) => {
  const cached = encodedAssetCache.get(src);
  if (!cached) {
    return null;
  }

  encodedAssetCache.delete(src);
  encodedAssetCache.set(src, cached);
  return cached;
};

const setCachedEncodedAsset = (src: string, entry: CachedEncodedAsset) => {
  if (encodedAssetCache.has(src)) {
    encodedAssetCache.delete(src);
  }
  encodedAssetCache.set(src, entry);

  if (encodedAssetCache.size > MAX_ENCODED_ASSET_CACHE_ENTRIES) {
    const oldestKey = encodedAssetCache.keys().next().value;
    if (oldestKey !== undefined) {
      encodedAssetCache.delete(oldestKey);
    }
  }
};

export const collectContentAddressedAssets = async (
  nodes: readonly NodeDocument[]
): Promise<{
  assets: Map<string, Uint8Array>;
  hrefBySrc: Map<string, string>;
}> => {
  const uniqueSources: string[] = [];
  const seenSources = new Set<string>();

  const collectSource = (src: string | undefined | null) => {
    if (!src || !src.startsWith("data:") || seenSources.has(src)) {
      return;
    }

    seenSources.add(src);
    uniqueSources.push(src);
  };

  for (const node of nodes) {
    if (node.type === "image") {
      collectSource(node.src);
    }

    if ("mask" in node && node.mask?.src) {
      collectSource(node.mask.src);
    }

    if (
      (node.type === "image" || node.type === "artboard") &&
      node.selectionChannels
    ) {
      for (const channel of node.selectionChannels) {
        collectSource(channel.src);
      }
    }
  }

  const assets = new Map<string, Uint8Array>();
  const hrefBySrc = new Map<string, string>();

  const encoded = await Promise.all(
    uniqueSources.map(async (src) => {
      const cached = getCachedEncodedAsset(src);
      if (cached) {
        return { ...cached, src };
      }

      const { bytes, mimeType } = decodeDataUrl(src);
      const digest = await sha256Hex(bytes);
      const entry: CachedEncodedAsset = {
        bytes,
        relativePath: formatAssetRelativePath(digest, mimeType),
      };
      setCachedEncodedAsset(src, entry);
      return { ...entry, src };
    })
  );

  for (const { bytes, relativePath, src } of encoded) {
    assets.set(relativePath, bytes);
    hrefBySrc.set(src, relativePath);
  }

  return { assets, hrefBySrc };
};

export const collectContentAddressedFonts = async (
  nodes: readonly NodeDocument[],
  readFontBytes?: ReadFontBytes
): Promise<{
  fontFilesByFontId: Map<string, string>;
  fonts: Map<string, Uint8Array>;
}> => {
  const fonts = new Map<string, Uint8Array>();
  const fontFilesByFontId = new Map<string, string>();

  if (!readFontBytes) {
    return { fontFilesByFontId, fonts };
  }

  const uniqueFonts: Array<{ font: LocalFontDescriptor; fontId: string }> = [];
  const seenFontIds = new Set<string>();

  for (const node of nodes) {
    if (node.type !== "text") {
      continue;
    }

    const fontId = getLocalFontId(node.font);
    if (seenFontIds.has(fontId)) {
      continue;
    }
    seenFontIds.add(fontId);
    uniqueFonts.push({ font: node.font, fontId });
  }

  const resolved = await Promise.all(
    uniqueFonts.map(async ({ font, fontId }) => {
      const rawBytes = await readFontBytes(font).catch(() => null);
      if (!rawBytes) {
        return null;
      }

      const bytes = new Uint8Array(rawBytes);
      const extension = detectStandaloneFontExtension(bytes);
      if (!extension) {
        return null;
      }

      const digest = await sha256Hex(bytes);
      return {
        bytes,
        fontId,
        relativePath: formatFontRelativePath(digest, extension),
      };
    })
  );

  for (const entry of resolved) {
    if (!entry) {
      continue;
    }

    fonts.set(entry.relativePath, entry.bytes);
    fontFilesByFontId.set(entry.fontId, entry.relativePath);
  }

  return { fontFilesByFontId, fonts };
};
