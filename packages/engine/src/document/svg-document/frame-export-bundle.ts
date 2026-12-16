import {
  type ArtboardNodeDocument,
  type LocalFontDescriptor,
  type NodeDocument,
  slugifyFrameFileName,
} from "@punchpress/punch-schema";
import { buildGeometryByIdSafe } from "../export";
import type { CachedGeometryReader } from "../export-geometry";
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
  getCachedGeometry?: CachedGeometryReader;
  includeSvg?: boolean;
  loadFont: (font: LocalFontDescriptor) => Promise<unknown>;
  nodes: readonly NodeDocument[];
  readFontBytes?: ReadFontBytes;
}

const collectFrameSubtrees = (
  nodes: readonly NodeDocument[],
  artboards: readonly ArtboardNodeDocument[]
) => {
  const childrenByParentId = new Map<string, string[]>();
  for (const node of nodes) {
    const children = childrenByParentId.get(node.parentId);
    if (children) {
      children.push(node.id);
    } else {
      childrenByParentId.set(node.parentId, [node.id]);
    }
  }

  const frameIdsByNodeId = new Map<string, string[]>();
  const exportedNodeIds = new Set<string>();

  for (const artboard of artboards) {
    const stack = [artboard.id];
    const visited = new Set<string>();

    while (stack.length > 0) {
      const currentId = stack.pop();
      if (!currentId || visited.has(currentId)) {
        continue;
      }

      visited.add(currentId);
      exportedNodeIds.add(currentId);
      const owners = frameIdsByNodeId.get(currentId);
      if (owners) {
        owners.push(artboard.id);
      } else {
        frameIdsByNodeId.set(currentId, [artboard.id]);
      }

      const children = childrenByParentId.get(currentId);
      if (children) {
        for (const childId of children) {
          stack.push(childId);
        }
      }
    }
  }

  const exportedNodes: NodeDocument[] = [];
  const frameNodesByFrameId = new Map<string, NodeDocument[]>();

  for (const node of nodes) {
    if (!exportedNodeIds.has(node.id)) {
      continue;
    }

    exportedNodes.push(node);
    const owners = frameIdsByNodeId.get(node.id);
    if (!owners) {
      continue;
    }

    for (const frameId of owners) {
      const bucket = frameNodesByFrameId.get(frameId);
      if (bucket) {
        bucket.push(node);
      } else {
        frameNodesByFrameId.set(frameId, [node]);
      }
    }
  }

  return { exportedNodes, frameNodesByFrameId };
};

export const buildFrameExportBundle = async ({
  fallbackVisuals,
  frameIds,
  getCachedGeometry,
  includeSvg = true,
  loadFont,
  nodes,
  readFontBytes,
}: BuildFrameExportBundleOptions): Promise<FrameExportBundle> => {
  const nodeById = new Map<string, NodeDocument>();
  for (const node of nodes) {
    nodeById.set(node.id, node);
  }

  const uniqueFrameIds = [...new Set(frameIds)];
  const artboards = uniqueFrameIds
    .map((id) => nodeById.get(id))
    .filter((node): node is ArtboardNodeDocument => node?.type === "artboard");

  if (artboards.length === 0) {
    return {
      assets: new Map(),
      fonts: new Map(),
      frames: [],
    };
  }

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

  const { exportedNodes, frameNodesByFrameId } = collectFrameSubtrees(
    nodes,
    artboards
  );

  const [{ assets, hrefBySrc }, { fontFilesByFontId, fonts }, geometryById] =
    await Promise.all([
      collectContentAddressedAssets(exportedNodes),
      collectContentAddressedFonts(exportedNodes, readFontBytes),
      buildGeometryByIdSafe(exportedNodes, loadFont, { getCachedGeometry }),
    ]);

  const resolveAssetHref = (src: string) => hrefBySrc.get(src) ?? src;
  const frames: FrameExportEntry[] = [];

  for (const artboard of artboards) {
    const svgFileName = slugifyFrameFileName(artboard.name, usedFileNames);
    const slug = svgFileName.replace(SVG_EXTENSION_RE, "");
    const frameNodes = frameNodesByFrameId.get(artboard.id) ?? [artboard];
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
