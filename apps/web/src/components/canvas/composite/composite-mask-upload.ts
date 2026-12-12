export interface MaskUploadEntry {
  canvas: OffscreenCanvas;
  data: Uint8ClampedArray;
  dirty: { height: number; width: number; x: number; y: number }[] | null;
  edits: number;
}

const UPLOAD_BAND_BYTES = 4 * 1024 * 1024;

export const writeMask = (
  entry: MaskUploadEntry,
  bounds: { height: number; width: number }
) => {
  const context = entry.canvas.getContext("2d");

  if (!context) {
    return;
  }

  const rects = entry.dirty?.length
    ? entry.dirty
    : [{ height: bounds.height, width: bounds.width, x: 0, y: 0 }];

  for (const rect of rects) {
    const band = Math.max(
      1,
      Math.min(rect.height, Math.floor(UPLOAD_BAND_BYTES / (rect.width * 4)))
    );
    let image: ImageData | null = null;

    for (let top = 0; top < rect.height; top += band) {
      const rows = Math.min(band, rect.height - top);

      if (!image || image.height !== rows) {
        image = new ImageData(rect.width, rows);
      }

      for (let row = 0; row < rows; row += 1) {
        const offset = (rect.y + top + row) * bounds.width + rect.x;

        for (let column = 0; column < rect.width; column += 1) {
          image.data[(row * rect.width + column) * 4 + 3] =
            entry.data[offset + column];
        }
      }

      context.putImageData(image, rect.x, rect.y + top);
    }
  }
};
