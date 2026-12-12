import { stat } from "node:fs/promises";
import path from "node:path";
import type {
  DesktopImageMimeType,
  DesktopOpenedImageResult,
} from "@punchpress/desktop-ipc";
import { getOpenableFileKind } from "./openable-files.js";

/**
 * Supports generic `punchpress://open` deep links:
 * - `punchpress://open?path=/abs/path/to/file-or-folder` (supports repeated `path` params)
 * - `punchpress://open?url=<image url>[&name=<file name>]`
 */
export const OPEN_LINK_SCHEME = "punchpress";

const MAX_OPEN_LINK_IMAGE_BYTES = 200 * 1024 * 1024;
const IMAGE_MIME_BY_EXTENSION: Record<string, DesktopImageMimeType> = {
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface OpenLinkImageRequest {
  fileName: string;
  imageUrl: string;
  kind: "image-url";
}

export interface OpenLinkPathsRequest {
  kind: "paths";
  paths: string[];
}

export type OpenLinkRequest = OpenLinkImageRequest | OpenLinkPathsRequest;

export interface ValidatedOpenLinkPath {
  kind: "directory" | "document" | "image";
  path: string;
}

export type ValidateOpenLinkPathsResult =
  | {
      entries: ValidatedOpenLinkPath[];
      ok: true;
    }
  | {
      error: string;
      invalidPath: string;
      ok: false;
    };

export const extractOpenLinksFromArgv = (argv: string[]) => {
  return argv.filter(
    (value) =>
      typeof value === "string" && value.startsWith(`${OPEN_LINK_SCHEME}://`)
  );
};

export const parseOpenLink = (link: string): OpenLinkRequest | null => {
  const url = safeParseUrl(link);

  if (!(url?.protocol === `${OPEN_LINK_SCHEME}:` && url.hostname === "open")) {
    return null;
  }

  const rawPaths = url.searchParams.getAll("path");

  if (rawPaths.length > 0) {
    const resolvedPaths: string[] = [];
    const seen = new Set<string>();

    for (const rawPath of rawPaths) {
      const trimmed = rawPath.trim();

      if (
        trimmed.length === 0 ||
        trimmed.includes("\0") ||
        !path.isAbsolute(trimmed)
      ) {
        return null;
      }

      const resolved = path.resolve(trimmed);

      if (!seen.has(resolved)) {
        seen.add(resolved);
        resolvedPaths.push(resolved);
      }
    }

    return resolvedPaths.length > 0
      ? { kind: "paths", paths: resolvedPaths }
      : null;
  }

  const imageUrl = safeParseUrl(url.searchParams.get("url") ?? "");

  if (!(imageUrl && isAllowedImageSource(imageUrl))) {
    return null;
  }

  const fileName =
    url.searchParams.get("name")?.trim() ||
    decodeURIComponent(path.posix.basename(imageUrl.pathname)) ||
    "image";

  return {
    fileName: path.basename(fileName),
    imageUrl: imageUrl.toString(),
    kind: "image-url",
  };
};

export const validateOpenLinkPaths = async (
  paths: readonly string[]
): Promise<ValidateOpenLinkPathsResult> => {
  if (paths.length === 0) {
    return {
      error: "No paths were provided in the PunchPress link.",
      invalidPath: "",
      ok: false,
    };
  }

  const entries: ValidatedOpenLinkPath[] = [];

  for (const candidatePath of paths) {
    if (
      typeof candidatePath !== "string" ||
      candidatePath.trim().length === 0 ||
      candidatePath.includes("\0") ||
      !path.isAbsolute(candidatePath)
    ) {
      return {
        error: `Invalid path in PunchPress link: ${candidatePath}`,
        invalidPath: String(candidatePath),
        ok: false,
      };
    }

    const resolvedPath = path.resolve(candidatePath);

    try {
      const stats = await stat(resolvedPath);

      if (stats.isDirectory()) {
        entries.push({ kind: "directory", path: resolvedPath });
        continue;
      }

      if (!stats.isFile()) {
        return {
          error: `Path is not a regular file or folder: ${resolvedPath}`,
          invalidPath: resolvedPath,
          ok: false,
        };
      }

      const fileKind = getOpenableFileKind(resolvedPath);
      if (!fileKind) {
        return {
          error: `Unsupported file type: ${path.basename(resolvedPath)}`,
          invalidPath: resolvedPath,
          ok: false,
        };
      }

      entries.push({ kind: fileKind, path: resolvedPath });
    } catch {
      return {
        error: `Path does not exist: ${resolvedPath}`,
        invalidPath: resolvedPath,
        ok: false,
      };
    }
  }

  return { entries, ok: true };
};

export const fetchOpenLinkImage = async (
  request: Pick<OpenLinkImageRequest, "fileName" | "imageUrl">,
  fetchImage: typeof fetch = fetch
): Promise<DesktopOpenedImageResult> => {
  const response = await fetchImage(request.imageUrl);

  if (!response.ok) {
    throw new Error(`Image download failed (${response.status}).`);
  }

  const mimeType = resolveImageMimeType(
    response.headers.get("content-type"),
    request.fileName
  );

  if (!mimeType) {
    throw new Error("The linked file is not a PNG or JPG image.");
  }

  const declaredLength = Number(response.headers.get("content-length"));

  if (declaredLength > MAX_OPEN_LINK_IMAGE_BYTES) {
    throw new Error("The linked image is too large to open.");
  }

  const contents = await response.arrayBuffer();

  if (contents.byteLength > MAX_OPEN_LINK_IMAGE_BYTES) {
    throw new Error("The linked image is too large to open.");
  }

  return {
    contents,
    fileHandle: null,
    fileName: withImageExtension(request.fileName, mimeType),
    kind: "image",
    mimeType,
  };
};

const safeParseUrl = (value: string) => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

// HTTPS anywhere; plain HTTP only for local development servers.
const isAllowedImageSource = (url: URL) => {
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))
  );
};

const resolveImageMimeType = (contentType: string | null, fileName: string) => {
  const mimeType = contentType?.split(";")[0].trim().toLowerCase();

  if (mimeType === "image/png" || mimeType === "image/jpeg") {
    return mimeType;
  }

  return IMAGE_MIME_BY_EXTENSION[path.extname(fileName).toLowerCase()] ?? null;
};

const withImageExtension = (fileName: string, mimeType: string) => {
  const extension = path.extname(fileName).toLowerCase();

  if (IMAGE_MIME_BY_EXTENSION[extension] === mimeType) {
    return fileName;
  }

  return `${fileName}${mimeType === "image/png" ? ".png" : ".jpg"}`;
};
