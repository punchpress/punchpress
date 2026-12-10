// The canvas tools a host can offer, in rail order. `kbd` is display data
// and matches the shortcuts in `tool.ts` (`R` picks the shape tool's
// rectangle). Tools that share a letter list it unshifted: `W` picks Quick
// Selection and Shift+W cycles to Magic Wand. Icons stay host-side, keyed by
// `id`.
export const TOOL_DEFINITIONS = [
  { id: "pointer", kbd: "v", label: "Select" },
  { id: "node", kbd: "a", label: "Node" },
  { id: "marquee", kbd: "m", label: "Marquee" },
  { id: "lasso", kbd: "l", label: "Lasso" },
  { id: "quickSelection", kbd: "w", label: "Quick Selection" },
  { id: "magicWand", kbd: "w", label: "Magic Wand" },
  { id: "pen", kbd: "p", label: "Pen" },
  { id: "shape", kbd: "r", label: "Shape" },
  { id: "text", kbd: "t", label: "Text" },
  { id: "brush", kbd: "b", label: "Brush" },
  { id: "eraser", kbd: "e", label: "Eraser" },
  { id: "comment", kbd: "c", label: "Comment" },
  { id: "hand", kbd: "h", label: "Hand" },
] as const;

type ToolDefinition = (typeof TOOL_DEFINITIONS)[number];
export type ToolId = ToolDefinition["id"];
