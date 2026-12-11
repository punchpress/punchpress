import { Icon } from "@/components/icons/icon";

export const LAYER_SHORTCUTS = {
  duplicate: "⌘J",
  flipHorizontal: "⇧H",
  flipVertical: "⇧V",
  bringToFront: "]",
  group: "⌘G",
  sendToBack: "[",
  ungroup: "⇧⌘G",
  clip: "⌥⌘G",
};

export const LayerGlyph = ({
  className = undefined,
  icon,
  size = 18,
  strokeWidth = 1.8,
}) => {
  return (
    <Icon
      className={className}
      color="currentColor"
      icon={icon}
      size={size}
      {...(typeof strokeWidth === "number" ? { strokeWidth } : {})}
    />
  );
};
