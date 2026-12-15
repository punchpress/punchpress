import { randomUUID } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const writeDocument = async (
  file: string,
  data: string | Uint8Array
) => {
  if (!file.toLowerCase().endsWith(".design")) return writeFile(file, data);
  if (typeof data === "string")
    throw new Error("Expected a binary design document.");
  const staging = path.join(path.dirname(file), "." + randomUUID() + ".tmp");
  try {
    await writeFile(staging, data, { flag: "wx", flush: true });
    await rename(staging, file);
  } catch (error) {
    await unlink(staging).catch(() => undefined);
    throw error;
  }
};
