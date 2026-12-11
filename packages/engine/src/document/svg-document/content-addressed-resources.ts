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

export const collectContentAddressedAssets = async (
  nodes: readonly NodeDocument[]
): Promise<{
  assets: Map<string, Uint8Array>;
  hrefBySrc: Map<string, string>;
}> => {
  const assets = new Map<string, Uint8Array>();
  const hrefBySrc = new Map<string, string>();

  const registerDataUrl = async (src: string | undefined | null) => {
    if (!src || !src.startsWith("data:") || hrefBySrc.has(src)) {
      return;
    }

    const { bytes, mimeType } = decodeDataUrl(src);
    const digest = await sha256Hex(bytes);
    const relativePath = formatAssetRelativePath(digest, mimeType);
    assets.set(relativePath, bytes);
    hrefBySrc.set(src, relativePath);
  };

  for (const node of nodes) {
    if (node.type === "image") {
      await registerDataUrl(node.src);
    }

    if ("mask" in node && node.mask?.src) {
      await registerDataUrl(node.mask.src);
    }

    if (
      (node.type === "image" || node.type === "artboard") &&
      node.selectionChannels
    ) {
      for (const channel of node.selectionChannels) {
        await registerDataUrl(channel.src);
      }
    }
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

    const rawBytes = await readFontBytes(node.font).catch(() => null);
    if (!rawBytes) {
      continue;
    }

    const bytes = new Uint8Array(rawBytes);
    const extension = detectStandaloneFontExtension(bytes);

    // Explicitly skip .ttc collections and non-standalone font containers.
    if (!extension) {
      continue;
    }

    const digest = await sha256Hex(bytes);
    const relativePath = formatFontRelativePath(digest, extension);
    fonts.set(relativePath, bytes);
    fontFilesByFontId.set(fontId, relativePath);
  }

  return { fontFilesByFontId, fonts };
};
