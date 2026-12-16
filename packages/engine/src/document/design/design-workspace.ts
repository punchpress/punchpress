import type { DesignDocument, Surface } from "@punchpress/design-format";
import {
  encodeDataUrl,
  getMimeTypeForRasterPath,
  type NodeDocument,
  PUNCH_SVG_NAMESPACE,
  PUNCH_WORKSPACE_SCHEMA,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  FolderWorkspaceBundle,
  OpenedFolderContents,
} from "../svg-document/folder-workspace";
import { bucketNodesByTopLevelRoot } from "../svg-document/frame-node-buckets";

const decoder = new TextDecoder();
const encoder = new TextEncoder();

export const openDesignWorkspace = ({
  design,
  files,
}: DesignDocument): OpenedFolderContents => {
  const assets: OpenedFolderContents["assets"] = {};
  const fonts: OpenedFolderContents["fonts"] = [];
  const svgFilesByName: Record<string, string> = {};
  for (const [path, bytes] of files) {
    if (path.startsWith("assets/")) assets[path] = bytes;
    if (path.startsWith("fonts/"))
      fonts.push({ bytes, fileName: path.slice(6), relativePath: path });
    if (path.startsWith("frames/"))
      svgFilesByName[path] = decoder
        .decode(bytes)
        .replace(
          /(<feImage\b[^>]*?\shref=")#pp-mask-([a-f0-9]{64})"/g,
          '$1assets/$2.png"'
        )
        .replace(/((?:href|punch:font-file)\s*=\s*["'])\.\.\//g, "$1");
  }
  const frames = design.frames.map(
    ({ source, id, name, width, height, background, locked, x, y }) => ({
      file: source,
      id,
      name,
      width,
      height,
      background: background ?? null,
      locked: locked ?? false,
      x,
      y,
    })
  );
  return {
    assets,
    fonts,
    folderName: design.name,
    rootVisualFiles: [],
    svgFilesByName,
    manifestJson: JSON.stringify({
      schema: PUNCH_WORKSPACE_SCHEMA,
      frames,
      pasteboard: design.pasteboard?.source,
    }),
  };
};

export const writeSurface = (
  files: Map<string, Uint8Array>,
  bundle: FolderWorkspaceBundle,
  source: string,
  svg: string
): Surface => {
  const images: string[] = [];
  const fonts: string[] = [];
  const definitions: string[] = [];
  const masks = new Set<string>();
  const artwork = svg.replace(
    /(<feImage\b[^>]*?\shref=")assets\/([a-f0-9]{64})\.png"/g,
    (_match, prefix: string, hash: string) => {
      masks.add(hash);
      return prefix + "#pp-mask-" + hash + '"';
    }
  );
  for (const hash of masks)
    definitions.push(
      '<image id="pp-mask-' +
        hash +
        '" href="assets/' +
        hash +
        '.png" preserveAspectRatio="none"/>'
    );
  for (const [path, bytes] of bundle.assets) {
    if (!svg.includes(path)) continue;
    files.set(path, bytes);
    images.push(path);
    if (
      !artwork.includes('href="' + path + '"') &&
      !masks.has(path.slice(7, -4))
    )
      definitions.push('<image href="' + path + '"/>');
  }
  for (const [path, bytes] of bundle.fonts) {
    if (!svg.includes(path)) continue;
    files.set(path, bytes);
    fonts.push(path);
  }
  const linked = artwork
    .replace(
      "</svg>",
      definitions.length
        ? "<defs>" + definitions.join("") + "</defs></svg>"
        : "</svg>"
    )
    .replace(/((?:href|punch:font-file)=")(assets|fonts)\//g, "$1../$2/");
  files.set(source, encoder.encode(linked));
  return { source, images, fonts };
};

export const pasteboardWithComments = (bundle: FolderWorkspaceBundle) => {
  if (!bundle.commentsJson) return bundle.pasteboardSvg;
  const svg =
    bundle.pasteboardSvg ??
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:punch="' +
      PUNCH_SVG_NAMESPACE +
      '" punch:format="1"></svg>';
  const { records } = JSON.parse(bundle.commentsJson);
  const value = JSON.stringify(records)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return svg.replace("<svg ", () => '<svg punch:comments="' + value + '" ');
};

export const previewSource = (svg: string, assets: Map<string, Uint8Array>) =>
  svg.replace(/href="(assets\/[^"]+)"/g, (match, path: string) => {
    const bytes = assets.get(path);
    return bytes
      ? 'href="' + encodeDataUrl(bytes, getMimeTypeForRasterPath(path)) + '"'
      : match;
  });

export interface SavedArchiveSnapshot {
  encoded: Uint8Array;
  fontRevision: number;
  hasPreview: boolean;
  name: string;
  records: Record<string, unknown>;
}

const sameRecords = (
  left: Record<string, unknown>,
  right: Record<string, unknown>
) => {
  if (left === right) return true;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  for (const key of rightKeys) {
    if (left[key] !== right[key]) return false;
  }
  return true;
};

export const rememberDesignSource = (
  document: DesignDocument,
  nodes: readonly NodeDocument[],
  effects: readonly unknown[],
  saved?: SavedArchiveSnapshot
) => {
  const beforeByFrameId = bucketNodesByTopLevelRoot(nodes).nodesByRootId;
  let cachedAfterNodes: readonly NodeDocument[] | null = null;
  let cachedAfterByFrameId: Map<string, NodeDocument[]> | null = null;

  const getAfterByFrameId = (currentNodes: readonly NodeDocument[]) => {
    if (cachedAfterNodes !== currentNodes || !cachedAfterByFrameId) {
      cachedAfterNodes = currentNodes;
      cachedAfterByFrameId =
        bucketNodesByTopLevelRoot(currentNodes).nodesByRootId;
    }
    return cachedAfterByFrameId;
  };

  return {
    document,
    matchesSaved: (
      records: Record<string, unknown>,
      currentEffects: readonly unknown[],
      fontRevision: number
    ) =>
      Boolean(
        saved &&
        saved.fontRevision === fontRevision &&
        currentEffects.length === effects.length &&
        !currentEffects.some((effect, i) => effect !== effects[i]) &&
        sameRecords(saved.records, records)
      ),
    saved,
    unchanged: (id: string, editor: Editor) => {
      const current = editor.historyManager.getAppliedEffects();
      if (
        current.length !== effects.length ||
        current.some((effect, i) => effect !== effects[i])
      )
        return false;
      const before = beforeByFrameId.get(id) ?? [];
      const after = getAfterByFrameId(editor.nodes.all).get(id) ?? [];
      return (
        before.length === after.length &&
        before.every((node, i) => node === after[i])
      );
    },
  };
};
