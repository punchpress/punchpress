import {
  ArtboardIcon,
  RectangleIcon,
  TextIcon,
} from "@/components/canvas/tool-glyphs";
import {
  FolderIcon,
  FolderOpenIcon,
  ImageIcon,
} from "@/components/icons/documents";
import { LayersIcon } from "@/components/icons/layers";
import { PathIcon, ShapesIcon } from "@/components/icons/paths";
import { LayerGlyph } from "./layer-glyph";

const NODE_TYPE_ICONS: Record<string, typeof ArtboardIcon> = {
  artboard: ArtboardIcon,
  empty: LayersIcon,
  image: ImageIcon,
  path: PathIcon,
  shape: RectangleIcon,
  vector: ShapesIcon,
};

interface LayerNodeIconProps {
  isGroup?: boolean;
  receiving?: boolean;
  nodeType?: string | null;
}

export const LayerNodeIcon = ({
  isGroup = false,
  receiving = false,
  nodeType = null,
}: LayerNodeIconProps) => {
  const icon = isGroup
    ? receiving
      ? FolderOpenIcon
      : FolderIcon
    : (NODE_TYPE_ICONS[nodeType ?? ""] ?? TextIcon);

  return (
    <LayerGlyph className="size-(--layer-icon)" icon={icon} strokeWidth={1.8} />
  );
};
