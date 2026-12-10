import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { getFontFaceKey, type PunchFontFace } from "@punchpress/punch-schema";
import opentype from "opentype.js";

const FONT_EXTENSIONS = new Set([".otf", ".ttf", ".woff"]);

// Standalone default font source: the faces in one folder (not recursive),
// named by their own family and subfamily tables.
export const loadFontDirectory = async (
  directory: string
): Promise<PunchFontFace[]> => {
  const files = (await readdir(directory)).filter((file) =>
    FONT_EXTENSIONS.has(extname(file).toLowerCase())
  );

  // A folder of fonts often holds files this reader can't parse; they are
  // skipped, and text that needs them fails later as a missing font.
  const faces = await Promise.allSettled(
    files.map((file) => readFontFile(join(directory, file)))
  );

  return faces.flatMap((face) =>
    face.status === "fulfilled" ? [face.value] : []
  );
};

export const readFontFile = async (path: string): Promise<PunchFontFace> => {
  const bytes = await readFile(path);
  const font = opentype.parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  );
  const names = font.names as Record<string, { en?: string } | undefined>;
  const family = names.preferredFamily?.en || names.fontFamily?.en;
  const subfamily =
    names.preferredSubfamily?.en || names.fontSubfamily?.en || "Regular";

  if (!family) {
    throw new Error(`Font ${path} has no family name.`);
  }

  const key = getFontFaceKey({ family, style: subfamily });

  return {
    family,
    src: { url: pathToFileURL(path).href },
    style: key.style,
    weight: key.weight,
  };
};
