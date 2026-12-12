import {
  ARTBOARD_HEIGHT,
  ARTBOARD_WIDTH,
  type Editor,
} from "@punchpress/engine";
import {
  ArtboardIcon,
  BrushIcon,
  CommentIcon,
  EllipseIcon,
  EllipseMarqueeIcon,
  EraserIcon,
  HandIcon,
  LassoIcon,
  MagnetIcon,
  MarqueeIcon,
  NodeIcon,
  PenIcon,
  PointerIcon,
  PolygonLassoIcon,
  QuickSelectionIcon,
  RectangleIcon,
  StarIcon,
  TextIcon,
  WandIcon,
} from "@/components/canvas/tool-glyphs";

export const CANVAS_TOOLS = {
  brush: { icon: BrushIcon, id: "brush", label: "Brush", shortcut: "B" },
  comment: {
    icon: CommentIcon,
    id: "comment",
    label: "Comment",
    shortcut: "C",
  },
  eraser: { icon: EraserIcon, id: "eraser", label: "Eraser", shortcut: "E" },
  hand: { icon: HandIcon, id: "hand", label: "Hand", shortcut: "H" },
  node: { icon: NodeIcon, id: "node", label: "Node", shortcut: "A" },
  pen: { icon: PenIcon, id: "pen", label: "Pen", shortcut: "P" },
  pointer: {
    icon: PointerIcon,
    id: "pointer",
    label: "Pointer",
    shortcut: "V",
  },
  text: { icon: TextIcon, id: "text", label: "Text", shortcut: "T" },
  quickSelection: {
    icon: QuickSelectionIcon,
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
  { icon: RectangleIcon, key: "polygon", label: "Rectangle", shortcut: "R" },
  { icon: EllipseIcon, key: "ellipse", label: "Ellipse", shortcut: "O" },
  { icon: StarIcon, key: "star", label: "Star", shortcut: "S" },
];

export const MARQUEE_OPTIONS = [
  {
    icon: MarqueeIcon,
    key: "rect",
    label: "Rectangular Marquee",
    shortcut: "M",
  },
  {
    icon: EllipseMarqueeIcon,
    key: "ellipse",
    label: "Elliptical Marquee",
    shortcut: "⇧M",
  },
] as const;

export const LASSO_OPTIONS = [
  { icon: LassoIcon, key: "freehand", label: "Lasso", shortcut: "L" },
  {
    icon: PolygonLassoIcon,
    key: "polygonal",
    label: "Polygonal Lasso",
    shortcut: "⇧L",
  },
  {
    icon: MagnetIcon,
    key: "magnetic",
    label: "Magnetic Lasso",
    shortcut: "⇧L",
  },
] as const;

export const ARTBOARD_ICON = ArtboardIcon;

export const addArtboardToCurrentView = (editor: Editor) => {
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
