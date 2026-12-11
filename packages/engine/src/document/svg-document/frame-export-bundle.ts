import {
  type ArtboardNodeDocument,
  type LocalFontDescriptor,
  type NodeDocument,
  slugifyFrameFileName,
} from "@punchpress/punch-schema";
import { getSubtreeNodeIds } from "../../nodes/node-tree";
import { buildGeometryByIdSafe } from "../export";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { buildSvgExport } from "../svg-export/svg-export";
import {
  collectContentAddressedAssets,
  collectContentAddressedFonts,
  type ReadFontBytes,
} from "./content-addressed-resources";

const SVG_EXTENSION_RE = /\.svg$/i;

export interface FrameExportEntry {
  frameId: string;
  frameName: string;
  pngFileName: string;
  slug: string;
  svg: string | null;
  svgFileName: string;
}

export interface FrameExportBundle {
  assets: Map<string, Uint8Array>;
  fonts: Map<string, Uint8Array>;
  frames: FrameExportEntry[];
}

export interface BuildFrameExportBundleOptions {
  fallbackVisuals?: ReadonlyMap<string, BakedNodeVisual>;
  frameIds: readonly string[];
  includeSvg?: boolean;
  loadFont: (font: LocalFontDescriptor) => Promise<unknown>;
  nodes: readonly NodeDocument[];
  readFontBytes?: ReadFontBytes;
}

export const buildFrameExportBundle = async ({
  fallbackVisuals,
  frameIds,
  includeSvg = true,
  loadFont,
  nodes,
  readFontBytes,
}: BuildFrameExportBundleOptions): Promise<FrameExportBundle> => {
  const uniqueFrameIds = [...new Set(frameIds)];
  const artboards = uniqueFrameIds
    .map((id) => nodes.find((node) => node.id === id))
    .filter(
      (node): node is ArtboardNodeDocument => node?.type === "artboard"
    );

  if (artboards.length === 0) {
    return {
      assets: new Map(),
      fonts: new Map(),
      frames: [],
    };
  }

  const exportedNodeIds = new Set<string>();
  const subtreeIdsByFrameId = new Map<string, Set<string>>();

  for (const artboard of artboards) {
    const subtreeIds = new Set(getSubtreeNodeIds(nodes, artboard.id));
    subtreeIdsByFrameId.set(artboard.id, subtreeIds);
    for (const id of subtreeIds) {
      exportedNodeIds.add(id);
    }
  }

  const exportedNodes = nodes.filter((node) => exportedNodeIds.has(node.id));
  const usedFileNames = new Set<string>();

  if (!includeSvg) {
    return {
      assets: new Map(),
      fonts: new Map(),
      frames: artboards.map((artboard) => {
        const svgFileName = slugifyFrameFileName(artboard.name, usedFileNames);
        const slug = svgFileName.replace(SVG_EXTENSION_RE, "");

        return {
          frameId: artboard.id,
          frameName: artboard.name,
          pngFileName: `${slug}.png`,
          slug,
          svg: null,
          svgFileName,
        };
      }),
    };
  }

  const [{ assets, hrefBySrc }, { fontFilesByFontId, fonts }, geometryById] =
    await Promise.all([
      collectContentAddressedAssets(exportedNodes),
      collectContentAddressedFonts(exportedNodes, readFontBytes),
      buildGeometryByIdSafe(exportedNodes, loadFont),
    ]);

  const resolveAssetHref = (src: string) => hrefBySrc.get(src) ?? src;
  const frames: FrameExportEntry[] = [];

  for (const artboard of artboards) {
    const svgFileName = slugifyFrameFileName(artboard.name, usedFileNames);
    const slug = svgFileName.replace(SVG_EXTENSION_RE, "");
    const subtreeIds = subtreeIdsByFrameId.get(artboard.id) ?? new Set();
    const frameNodes = exportedNodes.filter((node) => subtreeIds.has(node.id));
    const svg = buildSvgExport(frameNodes, geometryById, {
      background: artboard.background,
      editable: true,
      fallbackVisuals,
      fontFilesByFontId,
      frameNode: artboard,
      height: artboard.height,
      offsetX: artboard.transform.x,
      offsetY: artboard.transform.y,
      resolveAssetHref,
      rootId: artboard.id,
      width: artboard.width,
    });

    frames.push({
      frameId: artboard.id,
      frameName: artboard.name,
      pngFileName: `${slug}.png`,
      slug,
      svg,
      svgFileName,
    });
  }

  return {
    assets,
    fonts,
    frames,
  };
};
