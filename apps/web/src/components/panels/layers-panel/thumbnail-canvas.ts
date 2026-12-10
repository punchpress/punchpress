// Device pixels on the thumbnail's long side: the 18px slot at 2x.
const THUMBNAIL_PX = 36;

export interface ThumbnailSize {
  height: number;
  width: number;
}

export const fitThumbnail = (width: number, height: number): ThumbnailSize => {
  const scale = THUMBNAIL_PX / Math.max(width, height, 1);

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
