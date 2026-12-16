const PREVIEW_WIDTH_PX = 104;
const PREVIEW_HEIGHT_PX = 104;

export interface ThumbnailSize {
  height: number;
  width: number;
}

export const fitThumbnail = (width: number, height: number): ThumbnailSize => {
  const scale = Math.min(
    PREVIEW_WIDTH_PX / Math.max(1, width),
    PREVIEW_HEIGHT_PX / Math.max(1, height)
  );

  return {
    height: Math.max(1, Math.round(height * scale)),
    width: Math.max(1, Math.round(width * scale)),
  };
};

export const createCanvas = ({ height, width }: ThumbnailSize) => {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;
  return canvas;
};
