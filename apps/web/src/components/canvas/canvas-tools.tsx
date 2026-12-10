import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArtboardToolIcon,
  CircleIcon,
  Cursor01Icon,
  Cursor02Icon,
  SquareIcon,
  StarIcon,
  TextFontIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { ARTBOARD_HEIGHT, ARTBOARD_WIDTH } from "@punchpress/engine";
import {
  BrushIcon,
  CircleDashed,
  EraserIcon,
  HandIcon,
  Lasso,
  Magnet,
  MessageCircleIcon,
  PaintbrushIcon,
  PenToolIcon,
  Pentagon,
  SquareDashed,
  WandIcon,
} from "lucide-react";

// The canvas tools the tool rail offers. Icons come from two
// libraries; `ToolIcon` draws either.
export const CANVAS_TOOLS = {
  brush: { icon: BrushIcon, id: "brush", label: "Brush", shortcut: "B" },
  comment: {
    icon: MessageCircleIcon,
    id: "comment",
    label: "Comment",
    shortcut: "C",
  },
  eraser: { icon: EraserIcon, id: "eraser", label: "Eraser", shortcut: "E" },
  hand: { icon: HandIcon, id: "hand", label: "Hand", shortcut: "H" },
  node: { icon: Cursor02Icon, id: "node", label: "Node", shortcut: "A" },
  pen: { icon: PenToolIcon, id: "pen", label: "Pen", shortcut: "P" },
  pointer: {
    icon: Cursor01Icon,
    id: "pointer",
    label: "Pointer",
    shortcut: "V",
  },
  text: { icon: TextFontIcon, id: "text", label: "Text", shortcut: "T" },
  quickSelection: {
    icon: PaintbrushIcon,
    id: "quickSelection",
    label: "Quick Selection",
    shortcut: "W",
  },
  magicWand: {
    icon: WandIcon,
    id: "magicWand",
    label: "Magic Wand",
    shortcut: "⇧W",
  },
};

export type CanvasTool = (typeof CANVAS_TOOLS)[keyof typeof CANVAS_TOOLS];

export const SHAPE_OPTIONS = [
  { icon: SquareIcon, key: "polygon", label: "Rectangle", shortcut: "R" },
  { icon: CircleIcon, key: "ellipse", label: "Ellipse", shortcut: "O" },
  { icon: StarIcon, key: "star", label: "Star", shortcut: "S" },
];

export const MARQUEE_OPTIONS = [
  {
    icon: SquareDashed,
    key: "rect",
    label: "Rectangular Marquee",
    shortcut: "M",
  },
  {
    icon: CircleDashed,
    key: "ellipse",
    label: "Elliptical Marquee",
    shortcut: "⇧M",
  },
] as const;

export const LASSO_OPTIONS = [
  { icon: Lasso, key: "freehand", label: "Lasso", shortcut: "L" },
  {
    icon: Pentagon,
    key: "polygonal",
    label: "Polygonal Lasso",
    shortcut: "⇧L",
  },
  { icon: Magnet, key: "magnetic", label: "Magnetic Lasso", shortcut: "⇧L" },
] as const;

export const ARTBOARD_ICON = ArtboardToolIcon;

export const ToolIcon = ({ icon, strokeWidth = 1.7 }) => {
  if (Array.isArray(icon)) {
    return (
      <HugeiconsIcon
        color="currentColor"
        icon={icon}
        strokeWidth={strokeWidth}
      />
    );
  }

  const Icon = icon;

  return <Icon strokeWidth={strokeWidth + 0.1} />;
};

export const addArtboardToCurrentView = (editor) => {
  const shouldFitArtboard = editor.nodes.every((node) => node.type === "empty");
  const viewportCenter = editor.getViewportCenter() || {
    x: ARTBOARD_WIDTH / 2,
    y: ARTBOARD_HEIGHT / 2,
  };
  const origin = {
    x: viewportCenter.x - ARTBOARD_WIDTH / 2,
    y: viewportCenter.y - ARTBOARD_HEIGHT / 2,
  };
  const nodeId = editor.addArtboardNode(origin);

  if (!nodeId) {
    return;
  }

  if (shouldFitArtboard) {
    editor.scheduleViewportFocus([nodeId], {
      paddingX: ARTBOARD_WIDTH * 0.1,
      paddingY: ARTBOARD_HEIGHT * 0.1,
    });
  }
};
