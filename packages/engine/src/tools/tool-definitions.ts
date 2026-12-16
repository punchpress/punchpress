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
  { id: "bucket", kbd: "g", label: "Paint Bucket" },
  { id: "brush", kbd: "b", label: "Brush" },
  { id: "eraser", kbd: "e", label: "Eraser" },
  { id: "comment", kbd: "c", label: "Comment" },
  { id: "hand", kbd: "h", label: "Hand" },
] as const;

type ToolDefinition = (typeof TOOL_DEFINITIONS)[number];
export type ToolId = ToolDefinition["id"];
