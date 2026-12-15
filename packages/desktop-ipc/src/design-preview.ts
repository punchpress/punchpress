import { BlobReader, ZipReader } from "@zip.js/zip.js";

export const readDesignPreview = async (blob: Blob) => {
  if (blob.size > 520 * 1024 * 1024) return null;
  const reader = new ZipReader(new BlobReader(blob), {
    useWebWorkers: false,
    checkCrc32: true,
    checkLocalFilename: true,
  });
  try {
    let count = 0;
    for await (const entry of reader.getEntriesGenerator()) {
      if (++count > 4096) return null;
      if (entry.filename !== "preview.png") continue;
      if (
        entry.directory ||
        entry.symlink ||
        entry.encrypted ||
        entry.uncompressedSize > 8 * 1024 * 1024 ||
        entry.uncompressedSize < 45
      )
        return null;
      const data = new Uint8Array(entry.uncompressedSize);
      let offset = 0;
      await entry.getData(
        new WritableStream<Uint8Array>({
          write(chunk) {
            data.set(chunk, offset);
            offset += chunk.length;
          },
        })
      );
      const view = new DataView(data.buffer);
      if (
        offset !== data.length ||
        view.getUint32(0) !== 0x89504e47 ||
        view.getUint32(12) !== 0x49484452 ||
        view.getUint32(16) * view.getUint32(20) > 16777216
      )
        return null;
      return data.buffer;
    }
    return null;
  } finally {
    await reader.close();
  }
};
