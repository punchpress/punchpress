import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  findFontFace,
  MissingDocumentFontsError,
  type NodeDocument,
  type PunchFontFace,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import opentype from "opentype.js";

type DocumentFont = TextNodeDocument["font"];

// Every face the rendered text needs must come from the host. Nothing is
// substituted; a missing face fails the render before any output.
export const assertFontFaces = (
  textNodes: readonly NodeDocument[],
  fontFaces: readonly PunchFontFace[]
) => {
  const missing = new Map<string, DocumentFont>();

  for (const node of textNodes) {
    if (node.type === "text" && !findFontFace(fontFaces, node.font)) {
      missing.set(`${node.font.family}|${node.font.style}`, node.font);
    }
  }

  if (missing.size > 0) {
    throw new MissingDocumentFontsError([...missing.values()]);
  }
};

// The engine export's font loader. Faces outside the render target may be
// missing; their text gets no geometry, which nothing in the output reads.
export const createExportFontLoader = (fontFaces: readonly PunchFontFace[]) => {
  return async (font: DocumentFont) => {
    const face = findFontFace(fontFaces, font);

    if (!face) {
      return null;
    }

    const bytes = await readFontFaceBytes(face);

    try {
      return opentype.parse(bytes);
    } catch (error) {
      throw new Error(
        `Could not read font ${font.family} ${font.style} from ${face.src.url}: ${(error as Error).message}`
      );
    }
  };
};

const readFontFaceBytes = async (face: PunchFontFace) => {
  const { url } = face.src;

  if (url.startsWith("file:")) {
    const bytes = await readFile(fileURLToPath(url));
    return bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    );
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Could not fetch font ${face.family} from ${url}.`);
  }

  return response.arrayBuffer();
};
