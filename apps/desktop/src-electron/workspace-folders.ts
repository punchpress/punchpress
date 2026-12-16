import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  DesktopOpenedFolderResult,
  DesktopProjectFontFile,
  DesktopWorkspaceWriteFileEntry,
} from "@punchpress/desktop-ipc";
import { stampPunchPressFolderIcon } from "./folder-icon.js";

const FONT_EXTENSIONS = new Set([".otf", ".ttf"]);
const WORKSPACE_MANIFEST_FILE = "punchpress.json";
const WORKSPACE_COMMENTS_FILE = "comments.json";

const toArrayBuffer = (buffer: Buffer): ArrayBuffer => {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer;
};

export const readSiblingProjectFonts = async (
  directoryPath: string
): Promise<DesktopProjectFontFile[]> => {
  const fontsDir = path.join(directoryPath, "fonts");

  try {
    const entries = await readdir(fontsDir, { withFileTypes: true });
    const fontEntries = entries.filter(
      (entry) =>
        entry.isFile() &&
        FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
    );

    return await Promise.all(
      fontEntries.map(async (entry) => {
        const bytes = await readFile(path.join(fontsDir, entry.name));
        return {
          bytes: toArrayBuffer(bytes),
          fileName: entry.name,
          relativePath: `fonts/${entry.name}`,
        };
      })
    );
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
    const fileEntries = entries.filter((entry) => entry.isFile());
    const loaded = await Promise.all(
      fileEntries.map(async (entry) => {
        const bytes = await readFile(path.join(assetsDir, entry.name));
        return [`assets/${entry.name}`, toArrayBuffer(bytes)] as const;
      })
    );

    for (const [key, buffer] of loaded) {
      assets[key] = buffer;
    }
  } catch {
    return assets;
  }

  return assets;
};

export const readWorkspaceFolderAtPath = async (
  folderPath: string
): Promise<DesktopOpenedFolderResult> => {
  const resolvedFolder = path.resolve(folderPath);
  const [entries, assets, fonts] = await Promise.all([
    readdir(resolvedFolder, { withFileTypes: true }),
    readSiblingAssets(resolvedFolder),
    readSiblingProjectFonts(resolvedFolder),
  ]);

  let manifestJson: string | null = null;
  let commentsJson: string | null = null;
  const svgFilesByName: Record<string, string> = {};
  const fileEntries = entries.filter((entry) => entry.isFile());

  const loadedEntries = await Promise.all(
    fileEntries.map(async (entry) => {
      const lower = entry.name.toLowerCase();
      const fullPath = path.join(resolvedFolder, entry.name);

      if (lower === WORKSPACE_MANIFEST_FILE) {
        return {
          kind: "manifest" as const,
          text: await readFile(fullPath, "utf8"),
        };
      }

      if (lower === WORKSPACE_COMMENTS_FILE) {
        return {
          kind: "comments" as const,
          text: await readFile(fullPath, "utf8"),
        };
      }

      if (lower.endsWith(".svg")) {
        return {
          kind: "svg" as const,
          name: entry.name,
          text: await readFile(fullPath, "utf8"),
        };
      }

      if (lower.endsWith(".png")) {
        const bytes = await readFile(fullPath);
        return {
          bytes: toArrayBuffer(bytes),
          kind: "image" as const,
          mimeType: "image/png" as const,
          name: entry.name,
        };
      }

      if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
        const bytes = await readFile(fullPath);
        return {
          bytes: toArrayBuffer(bytes),
          kind: "image" as const,
          mimeType: "image/jpeg" as const,
          name: entry.name,
        };
      }

      return null;
    })
  );

  const rootVisualFiles: DesktopOpenedFolderResult["rootVisualFiles"] = [];

  for (const loaded of loadedEntries) {
    if (!loaded) {
      continue;
    }

    if (loaded.kind === "manifest") {
      manifestJson = loaded.text;
      continue;
    }

    if (loaded.kind === "comments") {
      commentsJson = loaded.text;
      continue;
    }

    if (loaded.kind === "svg") {
      svgFilesByName[loaded.name] = loaded.text;
      rootVisualFiles.push(loaded);
      continue;
    }

    rootVisualFiles.push(loaded);
  }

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
  files: readonly DesktopWorkspaceWriteFileEntry[]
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

  await stampPunchPressFolderIcon(resolvedRoot);
};
