import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { stampPunchPressFolderIcon } from "./folder-icon.js";

const FONT_EXTENSIONS = new Set([".otf", ".ttf"]);
const WORKSPACE_MANIFEST_FILE = "punchpress.json";
const WORKSPACE_COMMENTS_FILE = "comments.json";

export interface DesktopProjectFontPayload {
  bytes: ArrayBuffer;
  fileName: string;
  relativePath: string;
}

export interface DesktopOpenedFolderPayload {
  assets: Record<string, ArrayBuffer>;
  commentsJson: string | null;
  folderHandle: string;
  folderName: string;
  fonts: DesktopProjectFontPayload[];
  kind: "folder";
  manifestJson: string | null;
  rootVisualFiles: Array<
    | { kind: "svg"; name: string; text: string }
    | {
        bytes: ArrayBuffer;
        kind: "image";
        mimeType: "image/jpeg" | "image/png";
        name: string;
      }
  >;
  svgFilesByName: Record<string, string>;
}

const toArrayBuffer = (buffer: Buffer): ArrayBuffer => {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer;
};

export const readSiblingProjectFonts = async (
  directoryPath: string
): Promise<DesktopProjectFontPayload[]> => {
  const fontsDir = path.join(directoryPath, "fonts");

  try {
    const entries = await readdir(fontsDir, { withFileTypes: true });
    const fonts: DesktopProjectFontPayload[] = [];

    for (const entry of entries) {
      if (!entry.isFile()) {
        continue;
      }

      const extension = path.extname(entry.name).toLowerCase();
      if (!FONT_EXTENSIONS.has(extension)) {
        continue;
      }

      const bytes = await readFile(path.join(fontsDir, entry.name));
      fonts.push({
        bytes: toArrayBuffer(bytes),
        fileName: entry.name,
        relativePath: `fonts/${entry.name}`,
      });
    }

    return fonts;
  } catch {
    return [];
  }
};

export const readSiblingAssets = async (
  directoryPath: string
): Promise<Record<string, ArrayBuffer>> => {
  const assetsDir = path.join(directoryPath, "assets");
  const assets: Record<string, ArrayBuffer> = {};

  try {
    const entries = await readdir(assetsDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isFile()) {
        continue;
      }

      const bytes = await readFile(path.join(assetsDir, entry.name));
      assets[`assets/${entry.name}`] = toArrayBuffer(bytes);
    }
  } catch {
    // No assets directory beside this file.
  }

  return assets;
};

export const readWorkspaceFolderAtPath = async (
  folderPath: string
): Promise<DesktopOpenedFolderPayload> => {
  const resolvedFolder = path.resolve(folderPath);
  const entries = await readdir(resolvedFolder, { withFileTypes: true });

  let manifestJson: string | null = null;
  let commentsJson: string | null = null;
  const svgFilesByName: Record<string, string> = {};
  const rootVisualFiles: DesktopOpenedFolderPayload["rootVisualFiles"] = [];

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    const lower = entry.name.toLowerCase();
    const fullPath = path.join(resolvedFolder, entry.name);

    if (lower === WORKSPACE_MANIFEST_FILE) {
      manifestJson = await readFile(fullPath, "utf8");
      continue;
    }

    if (lower === WORKSPACE_COMMENTS_FILE) {
      commentsJson = await readFile(fullPath, "utf8");
      continue;
    }

    if (lower.endsWith(".svg")) {
      const text = await readFile(fullPath, "utf8");
      svgFilesByName[entry.name] = text;
      rootVisualFiles.push({ kind: "svg", name: entry.name, text });
      continue;
    }

    if (lower.endsWith(".png")) {
      const bytes = await readFile(fullPath);
      rootVisualFiles.push({
        bytes: toArrayBuffer(bytes),
        kind: "image",
        mimeType: "image/png",
        name: entry.name,
      });
      continue;
    }

    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
      const bytes = await readFile(fullPath);
      rootVisualFiles.push({
        bytes: toArrayBuffer(bytes),
        kind: "image",
        mimeType: "image/jpeg",
        name: entry.name,
      });
    }
  }

  const [assets, fonts] = await Promise.all([
    readSiblingAssets(resolvedFolder),
    readSiblingProjectFonts(resolvedFolder),
  ]);

  return {
    assets,
    commentsJson,
    folderHandle: resolvedFolder,
    folderName: path.basename(resolvedFolder),
    fonts,
    kind: "folder",
    manifestJson,
    rootVisualFiles,
    svgFilesByName,
  };
};

export interface WorkspaceWriteFileEntry {
  bytes?: ArrayBuffer | Uint8Array;
  relativePath: string;
  text?: string;
}

const resolveSafeFolderChildPath = (
  folderPath: string,
  relativePath: string
) => {
  const resolvedRoot = path.resolve(folderPath);
  const resolvedTarget = path.resolve(resolvedRoot, relativePath);

  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)
  ) {
    throw new Error(`Invalid workspace file path: ${relativePath}`);
  }

  return resolvedTarget;
};

export const writeWorkspaceFolderAtPath = async (
  folderPath: string,
  files: readonly WorkspaceWriteFileEntry[]
) => {
  const resolvedRoot = path.resolve(folderPath);
  await mkdir(resolvedRoot, { recursive: true });

  for (const file of files) {
    const targetPath = resolveSafeFolderChildPath(
      resolvedRoot,
      file.relativePath
    );
    await mkdir(path.dirname(targetPath), { recursive: true });

    if (file.text !== undefined) {
      await writeFile(targetPath, file.text, "utf8");
    } else if (file.bytes !== undefined) {
      const buffer =
        file.bytes instanceof Uint8Array
          ? Buffer.from(
              file.bytes.buffer,
              file.bytes.byteOffset,
              file.bytes.byteLength
            )
          : Buffer.from(file.bytes);
      await writeFile(targetPath, buffer);
    }
  }

  // Best-effort custom macOS Finder folder icon stamp.
  await stampPunchPressFolderIcon(resolvedRoot);
};
