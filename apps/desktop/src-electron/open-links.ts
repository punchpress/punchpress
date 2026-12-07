import path from "node:path";
import type { DesktopOpenedImage } from "./openable-files.js";

/**
 * `punchpress://open?url=<image url>[&name=<file name>]` opens a PNG or JPG
 * from the web as a new untitled document, so a browser button (Atlas's
 * Export menu) can hand an asset straight to the desktop app.
 */
export const OPEN_LINK_SCHEME = "punchpress";

const MAX_OPEN_LINK_IMAGE_BYTES = 200 * 1024 * 1024;
const IMAGE_MIME_BY_EXTENSION = {
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
} as const;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface OpenLinkRequest {
  fileName: string;
  imageUrl: string;
}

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

  const imageUrl = safeParseUrl(url.searchParams.get("url") ?? "");

  if (!(imageUrl && isAllowedImageSource(imageUrl))) {
    return null;
  }

  const fileName =
    url.searchParams.get("name")?.trim() ||
    decodeURIComponent(path.posix.basename(imageUrl.pathname)) ||
    "image";

  return { fileName: path.basename(fileName), imageUrl: imageUrl.toString() };
};

export const fetchOpenLinkImage = async (
  request: OpenLinkRequest,
  fetchImage: typeof fetch = fetch
): Promise<DesktopOpenedImage> => {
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
