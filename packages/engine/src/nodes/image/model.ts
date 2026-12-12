import {
  createRasterAssetId,
  type ImageMimeTypeDocument,
  type ImageNodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { createId } from "../text/model";

export interface DefaultImageNodeInput {
  height?: number;
  mimeType?: ImageMimeTypeDocument;
  name?: string;
  src?: string;
  width?: number;
}

export const createDefaultImageNode = ({
  height = 240,
  mimeType = "image/png",
  name = "Image",
  src = "",
  width = 240,
}: DefaultImageNodeInput = {}): ImageNodeDocument => {
  const id = createId();

  return {
    assetId: createRasterAssetId(id),
    baseHeight: height,
    baseWidth: width,
    baseX: 0,
    baseY: 0,
    height,
    id,
    mimeType,
    name,
    opacity: 1,
    parentId: ROOT_PARENT_ID,
    src,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 2250,
      y: 2700,
    },
    type: "image",
    visible: true,
    width,
  };
};
