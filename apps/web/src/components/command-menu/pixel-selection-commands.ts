import type { PixelSelectionCommandId } from "@punchpress/engine";

interface PixelSelectionCommandEntry {
  group: "Edit" | "Select";
  id: PixelSelectionCommandId;
  keywords: string[];
  label: string;
  shortcut?: string;
}

/** Palette rows for `editor.pixelSelection` commands, in Photoshop menu order. */
export const PIXEL_SELECTION_COMMANDS: PixelSelectionCommandEntry[] = [
  {
    group: "Select",
    id: "select-all",
    keywords: ["all"],
    label: "Select All",
    shortcut: "⌘A",
  },
  {
    group: "Select",
    id: "deselect",
    keywords: ["none", "clear"],
    label: "Deselect",
    shortcut: "⌘D",
  },
  {
    group: "Select",
    id: "reselect",
    keywords: ["restore"],
    label: "Reselect",
    shortcut: "⇧⌘D",
  },
  {
    group: "Select",
    id: "inverse",
    keywords: ["invert"],
    label: "Inverse",
    shortcut: "⇧⌘I",
  },
  {
    group: "Select",
    id: "color-range",
    keywords: ["color"],
    label: "Color Range…",
  },
  {
    group: "Select",
    id: "select-subject",
    keywords: ["subject", "ai"],
    label: "Select Subject",
  },
  {
    group: "Select",
    id: "feather",
    keywords: ["modify", "soften"],
    label: "Feather…",
    shortcut: "⇧F6",
  },
  {
    group: "Select",
    id: "expand",
    keywords: ["modify", "grow"],
    label: "Expand…",
  },
  {
    group: "Select",
    id: "contract",
    keywords: ["modify", "shrink"],
    label: "Contract…",
  },
  { group: "Select", id: "smooth", keywords: ["modify"], label: "Smooth…" },
  {
    group: "Select",
    id: "border",
    keywords: ["modify", "outline"],
    label: "Border…",
  },
  {
    group: "Select",
    id: "transform-selection",
    keywords: ["scale", "rotate"],
    label: "Transform Selection",
  },
  {
    group: "Select",
    id: "quick-mask",
    keywords: ["mask"],
    label: "Edit in Quick Mask Mode",
    shortcut: "Q",
  },
  {
    group: "Select",
    id: "save-selection",
    keywords: ["channel", "alpha"],
    label: "Save Selection…",
  },
  {
    group: "Select",
    id: "load-selection",
    keywords: ["channel", "alpha"],
    label: "Load Selection…",
  },
  {
    group: "Edit",
    id: "fill",
    keywords: ["paint", "color"],
    label: "Fill…",
    shortcut: "⇧F5",
  },
  { group: "Edit", id: "crop", keywords: ["image", "trim"], label: "Crop" },
];
