import type {
  DesktopExportTarget,
  DesktopExportTargetRunResult,
} from "@punchpress/desktop-ipc";
import { type Editor, getSubtreeNodeIds } from "@punchpress/engine";
import {
  getMissingDocumentFonts,
  MissingDocumentFontsError,
} from "@punchpress/punch-schema";
import { renderArtboardImage } from "./artboard-image-export";

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
};

export const getExportTargetFrameIds = (
  editor: Editor,
  candidateNodeIds?: readonly string[],
  { allowSingleFallback = false }: { allowSingleFallback?: boolean } = {}
): string[] => {
  const sourceIds: readonly string[] = candidateNodeIds ?? editor.selection.ids;
  const selectedArtboards = sourceIds.filter(
    (nodeId) => editor.nodes.get(nodeId)?.type === "artboard"
  );

  if (selectedArtboards.length > 0) {
    return [...new Set(selectedArtboards)];
  }

  if (!allowSingleFallback) {
    return [];
  }

  const allArtboards = editor.nodes.all.filter(
    (node: { id: string; type: string }) => node.type === "artboard"
  );
  return allArtboards.length === 1 ? [allArtboards[0].id] : [];
};

export const formatSendToTargetLabel = (
  targetName: string,
  frameCount: number
) => {
  if (frameCount <= 1) {
    return `Send Frame to ${targetName}`;
  }

  return `Send ${frameCount} Frames to ${targetName}`;
};

export const runExportTargetForFrames = async ({
  editor,
  frameIds,
  target,
}: {
  editor: Editor;
  frameIds: readonly string[];
  target: DesktopExportTarget;
}): Promise<DesktopExportTargetRunResult> => {
  const desktopExportTargets = window.electron?.exportTargets;

  if (!desktopExportTargets) {
    throw new Error(
      "Custom export targets are only available in the PunchPress desktop app."
    );
  }

  const artboards = [...new Set(frameIds)]
    .map((id) => editor.nodes.get(id))
    .filter((node) => node?.type === "artboard");

  if (artboards.length === 0) {
    throw new Error("Select at least one frame to export.");
  }

  const exportedNodeIds = new Set<string>();
  for (const artboard of artboards) {
    for (const id of getSubtreeNodeIds(editor.nodes.all, artboard.id)) {
      exportedNodeIds.add(id);
    }
  }
  const exportedNodes = editor.nodes.all.filter((node: { id: string }) =>
    exportedNodeIds.has(node.id)
  );
  const missingFonts = getMissingDocumentFonts(
    exportedNodes,
    editor.availableFonts
  );

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  const bundle = await editor.document.buildFrameExportBundleAsync(
    artboards.map((artboard) => artboard.id),
    { includeSvg: target.includeSvg }
  );

  const files: Array<{
    bytes?: ArrayBuffer;
    relativePath: string;
    text?: string;
  }> = [];

  for (const frameEntry of bundle.frames) {
    if (target.includeSvg && frameEntry.svg) {
      files.push({
        relativePath: frameEntry.svgFileName,
        text: frameEntry.svg,
      });
    }

    if (target.includePng) {
      const artboardNode = editor.nodes.get(frameEntry.frameId);
      if (artboardNode?.type === "artboard") {
        const pngBlob = await renderArtboardImage(editor, artboardNode, "png");
        files.push({
          bytes: await pngBlob.arrayBuffer(),
          relativePath: frameEntry.pngFileName,
        });
      }
    }
  }

  if (target.includeSvg) {
    for (const [relativePath, bytes] of [...bundle.assets, ...bundle.fonts]) {
      files.push({
        bytes: toArrayBuffer(bytes),
        relativePath,
      });
    }
  }

  return desktopExportTargets.run({
    files,
    frameCount: bundle.frames.length,
    targetId: target.id,
  });
};
